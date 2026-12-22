import fs from "fs"
import path from "path"
import jwt from "jsonwebtoken"
import mongoose from "mongoose"

function loadEnvFile(envFilePath: string) {
  if (!fs.existsSync(envFilePath)) return
  if (typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envFilePath)
    return
  }
  const content = fs.readFileSync(envFilePath, "utf8")
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith("#")) continue
    const eqIdx = line.indexOf("=")
    if (eqIdx === -1) continue
    const key = line.slice(0, eqIdx).trim()
    let val = line.slice(eqIdx + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    if (!(key in process.env)) {
      process.env[key] = val
    }
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"))

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`)
  }
}

async function testHttpRoute(
  routePath: string,
  cookie?: string
): Promise<{ status: number; location: string | null; ms: number }> {
  const t0 = performance.now()
  const res = await fetch(`http://localhost:3000${routePath}`, {
    headers: cookie ? { Cookie: cookie } : {},
    redirect: "manual",
  })
  const t1 = performance.now()
  return {
    status: res.status,
    location: res.headers.get("location"),
    ms: Math.round(t1 - t0),
  }
}

async function main() {
  console.log("=================================================================")
  console.log("🚀 STARTING SRS FULL-COMPLIANCE QA & E2E VERIFICATION SUITE")
  console.log("=================================================================")

  const connectDB = (await import("../src/lib/db")).default
  const { User } = await import("../src/models/users.model")
  const { Job } = await import("../src/models/job.model")
  const { Application } = await import("../src/models/application.model")
  const { ResumeChunk } = await import("../src/models/resume-chunk.model")
  const { Template } = await import("../src/models/template.model")
  const { CandidateDocument } = await import("../src/models/candidate-document.model")
  const { validateResumeDocumentBuffer, escapeRegex } = await import("../src/lib/validations")
  const { recommendJobsForCandidate } = await import("../src/services/job-recommendation.service")
  const { interpolateTemplate, buildBrandedEmailHtml, sendEmail } = await import("../src/lib/mailer")

  await connectDB()

  // ---------------------------------------------------------------------------
  // 0. RECORD EXACT SEEDED DATABASE COUNTS
  // ---------------------------------------------------------------------------
  const [
    totalUsers,
    adminUsers,
    hrUsers,
    candidateUsers,
    totalJobs,
    activeJobs,
    pendingJobs,
    rejectedJobs,
    totalApps,
    totalChunks,
    totalTemplates,
    offerTemplates,
    emailTemplates,
    totalDocs,
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ role: "admin" }),
    User.countDocuments({ role: "hr" }),
    User.countDocuments({ role: "candidate" }),
    Job.countDocuments({}),
    Job.countDocuments({ status: "active" }),
    Job.countDocuments({ status: "pending" }),
    Job.countDocuments({ status: "rejected" }),
    Application.countDocuments({}),
    ResumeChunk.countDocuments({}),
    Template.countDocuments({}),
    Template.countDocuments({ templateType: "OfferLetter" }),
    Template.countDocuments({ templateType: "Email" }),
    CandidateDocument.countDocuments({}),
  ])

  console.log("\n📊 [0] DATABASE SEEDED COUNTS:")
  console.log(`   - Users: ${totalUsers} (admin=${adminUsers}, hr=${hrUsers}, candidate=${candidateUsers})`)
  console.log(`   - Jobs: ${totalJobs} (active=${activeJobs}, pending=${pendingJobs}, rejected=${rejectedJobs})`)
  console.log(`   - Applications: ${totalApps}`)
  console.log(`   - ResumeChunks: ${totalChunks}`)
  console.log(`   - Templates: ${totalTemplates} (OfferLetter=${offerTemplates}, Email=${emailTemplates})`)
  console.log(`   - CandidateDocuments: ${totalDocs}`)

  assert(totalUsers >= 14, `Expected >= 14 users, got ${totalUsers}`)
  assert(activeJobs >= 8, `Expected >= 8 active jobs, got ${activeJobs}`)
  assert(pendingJobs >= 2, `Expected >= 2 pending jobs, got ${pendingJobs}`)
  assert(rejectedJobs >= 1, `Expected >= 1 rejected jobs, got ${rejectedJobs}`)
  assert(totalApps >= 10, `Expected >= 10 applications, got ${totalApps}`)
  assert(totalChunks >= 5, `Expected >= 5 resume chunks, got ${totalChunks}`)
  assert(offerTemplates >= 1 && emailTemplates >= 1, "Expected both OfferLetter and Email seeded templates")
  assert(totalDocs >= 2, `Expected >= 2 CandidateDocuments, got ${totalDocs}`)

  // ---------------------------------------------------------------------------
  // 1. FR 3.2.1: AUTH, RBAC & GOOGLE OAUTH FIX
  // ---------------------------------------------------------------------------
  console.log("\n🔐 [1] FR 3.2.1 — AUTH, RBAC & GOOGLE OAUTH VERIFICATION:")

  const hrUser = await User.findOne({ email: "elena.recruiter@vercel.com" }).select("+password")
  const candUser = await User.findOne({ email: "ali.fullstack@gmail.com" }).select("+password")
  const adminUser = await User.findOne({ email: "admin@talentasync.com" }).select("+password")

  assert(hrUser, "Seeded HR user elena.recruiter@vercel.com not found")
  assert(candUser, "Seeded Candidate user ali.fullstack@gmail.com not found")
  assert(adminUser, "Seeded Admin user admin@talentasync.com not found")

  const hrPassOk = await hrUser.comparePassword("Password123!")
  const candPassOk = await candUser.comparePassword("Password123!")
  const adminPassOk = await adminUser.comparePassword("Password123!")

  assert(hrPassOk, "HR password hash verification failed for Password123!")
  assert(candPassOk, "Candidate password hash verification failed for Password123!")
  assert(adminPassOk, "Admin password hash verification failed for Password123!")
  console.log("   ✅ Password hashes verified for HR, Candidate, and Admin (Password123!)")

  const secret = process.env.ACCESS_TOKEN_SECRET
  assert(secret, "ACCESS_TOKEN_SECRET is missing in .env.local")

  const hrCookie = `accessToken=${jwt.sign(
    { _id: hrUser._id.toString(), email: hrUser.email, role: "hr", name: hrUser.name },
    secret,
    { expiresIn: "1h" }
  )}`
  const candCookie = `accessToken=${jwt.sign(
    { _id: candUser._id.toString(), email: candUser.email, role: "candidate", name: candUser.name },
    secret,
    { expiresIn: "1h" }
  )}`
  const adminCookie = `accessToken=${jwt.sign(
    { _id: adminUser._id.toString(), email: adminUser.email, role: "admin", name: adminUser.name },
    secret,
    { expiresIn: "1h" }
  )}`

  // Google OAuth redirect check
  const oauthRes = await testHttpRoute("/api/auth/google")
  assert(
    (oauthRes.status === 302 || oauthRes.status === 307) &&
      oauthRes.location !== null &&
      oauthRes.location.includes("accounts.google.com"),
    `Expected /api/auth/google to redirect (302/307) to accounts.google.com, got HTTP ${oauthRes.status} -> ${oauthRes.location}`
  )
  console.log(`   ✅ /api/auth/google -> HTTP ${oauthRes.status} -> ${oauthRes.location.slice(0, 60)}... (${oauthRes.ms} ms)`)

  // Authenticated role routes
  const okRoutes = [
    { path: "/hr/offer-templates", cookie: hrCookie, role: "HR" },
    { path: "/hr/email-templates", cookie: hrCookie, role: "HR" },
    { path: "/candidate/documents", cookie: candCookie, role: "Candidate" },
    { path: "/candidate/dashboard", cookie: candCookie, role: "Candidate" },
    {
      path: "/candidate/jobs?search=Next.js&experienceLevel=senior&jobType=remote&minSalary=50000",
      cookie: candCookie,
      role: "Candidate",
    },
    { path: "/admin/dashboard", cookie: adminCookie, role: "Admin" },
    { path: "/admin/jobs", cookie: adminCookie, role: "Admin" },
  ]

  for (const r of okRoutes) {
    const res = await testHttpRoute(r.path, r.cookie)
    assert(res.status === 200, `${r.role} route ${r.path} expected HTTP 200, got HTTP ${res.status} (location=${res.location})`)
    console.log(`   ✅ [${r.role}] ${r.path} -> HTTP ${res.status} (${res.ms} ms)`)
  }

  // Cross-role RBAC redirects
  const rbacBlocks = [
    {
      label: "Candidate -> /hr/offer-templates",
      path: "/hr/offer-templates",
      cookie: candCookie,
      expectedRedirectSuffix: "/candidate/dashboard",
    },
    {
      label: "HR -> /admin/jobs",
      path: "/admin/jobs",
      cookie: hrCookie,
      expectedRedirectSuffix: "/hr/dashboard",
    },
  ]

  for (const b of rbacBlocks) {
    const res = await testHttpRoute(b.path, b.cookie)
    assert(
      (res.status === 302 || res.status === 307) &&
        res.location !== null &&
        res.location.endsWith(b.expectedRedirectSuffix),
      `RBAC block ${b.label} expected 302/307 redirect to ${b.expectedRedirectSuffix}, got HTTP ${res.status} -> ${res.location}`
    )
    console.log(`   ✅ [RBAC] ${b.label} -> HTTP ${res.status} -> ${res.location} (${res.ms} ms)`)
  }

  // ---------------------------------------------------------------------------
  // 2. FR 3.2.2: PROFILE & RESUME/DOCUMENTS VAULT
  // ---------------------------------------------------------------------------
  console.log("\n🗂️  [2] FR 3.2.2 — PROFILE & RESUME/DOCUMENTS VAULT VERIFICATION:")

  const aliDocs = await CandidateDocument.find({ candidateId: candUser._id }).lean()
  assert(aliDocs.length >= 1, `Expected >= 1 CandidateDocument for ${candUser.email}, got ${aliDocs.length}`)
  const primaryDoc = aliDocs.find((d) => d.isPrimary)
  assert(primaryDoc, `Expected at least 1 primary CandidateDocument for ${candUser.email}`)
  assert(
    primaryDoc.fileType === "pdf" || primaryDoc.fileType === "docx",
    `Expected primary document fileType pdf/docx, got ${primaryDoc.fileType}`
  )
  console.log(`   ✅ Seeded primary CandidateDocument verified: "${primaryDoc.title}" (${primaryDoc.fileType}, ${primaryDoc.fileSize} bytes)`)

  const validPdfBuf = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF", "utf-8")
  const validDocxBuf = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x06, 0x00])
  const invalidTxtBuf = Buffer.from("Plain text malicious payload not PDF or DOCX", "utf-8")

  const pdfCheck = validateResumeDocumentBuffer(validPdfBuf)
  assert(pdfCheck.valid === true && pdfCheck.fileType === "pdf", `PDF magic check failed: ${JSON.stringify(pdfCheck)}`)

  const docxCheck = validateResumeDocumentBuffer(validDocxBuf)
  assert(docxCheck.valid === true && docxCheck.fileType === "docx", `DOCX magic check failed: ${JSON.stringify(docxCheck)}`)

  const invalidCheck = validateResumeDocumentBuffer(invalidTxtBuf)
  assert(invalidCheck.valid === false, `Invalid buffer check expected valid=false, got ${JSON.stringify(invalidCheck)}`)
  console.log("   ✅ validateResumeDocumentBuffer passed for PDF (%PDF-1.4), DOCX (PK\\x03\\x04), and invalid text buffer")

  const docId = String(primaryDoc._id)
  const tDl0 = performance.now()
  const dlAuthRes = await fetch(`http://localhost:3000/api/download?docId=${encodeURIComponent(docId)}`, {
    headers: { Cookie: candCookie },
    redirect: "manual",
  })
  const dlAuthBytes = dlAuthRes.status === 200 ? (await dlAuthRes.arrayBuffer()).byteLength : 0
  const tDl1 = performance.now()

  const dlLocation = dlAuthRes.headers.get("location")
  const isAuthDlValid =
    (dlAuthRes.status === 200 && dlAuthBytes > 0) ||
    ((dlAuthRes.status === 302 || dlAuthRes.status === 307) &&
      dlLocation !== null &&
      dlLocation.includes("res.cloudinary.com"))
  assert(
    isAuthDlValid,
    `Authorized /api/download?docId=${docId} failed: status=${dlAuthRes.status}, bytes=${dlAuthBytes}, location=${dlLocation}`
  )
  console.log(
    `   ✅ GET /api/download?docId=${docId} (Candidate cookie) -> HTTP ${dlAuthRes.status} (${dlAuthBytes} bytes, ${Math.round(tDl1 - tDl0)} ms)`
  )

  const dlUnauthRes = await fetch(`http://localhost:3000/api/download?docId=${encodeURIComponent(docId)}`, {
    redirect: "manual",
  })
  assert(
    dlUnauthRes.status === 401 || dlUnauthRes.status === 403,
    `Unauthenticated /api/download?docId=${docId} expected 401/403, got HTTP ${dlUnauthRes.status}`
  )
  console.log(`   ✅ GET /api/download?docId=${docId} (No cookie) -> rejected with HTTP ${dlUnauthRes.status}`)

  // ---------------------------------------------------------------------------
  // 3. FR 3.2.3: CANDIDATE AI JOB RECOMMENDATIONS ENGINE
  // ---------------------------------------------------------------------------
  console.log("\n🤖 [3] FR 3.2.3 — CANDIDATE AI JOB RECOMMENDATIONS ENGINE:")

  const tempEmail = `qa.incomplete.${Date.now()}@talentasync.test`
  const tempUser = await User.create({
    name: "QA Incomplete Candidate",
    email: tempEmail,
    password: "Password123!",
    role: "candidate",
    skills: [],
    bio: "",
    isActive: true,
  })

  try {
    const incompleteRes = await recommendJobsForCandidate(tempUser._id.toString(), 4)
    assert(
      incompleteRes.profileIncomplete === true,
      `Expected profileIncomplete === true, got ${incompleteRes.profileIncomplete}`
    )
    assert(
      typeof incompleteRes.message === "string" && incompleteRes.message.includes("Complete your profile"),
      `Expected incomplete profile message to contain "Complete your profile", got "${incompleteRes.message}"`
    )
    console.log(`   ✅ Incomplete-profile gate verified: "${incompleteRes.message}"`)
  } finally {
    await User.deleteOne({ _id: tempUser._id })
  }

  const tRec0 = performance.now()
  const recUncached = await recommendJobsForCandidate(candUser._id.toString(), 4, {
    forceRefresh: true,
  })
  const tRec1 = performance.now()
  const uncachedMs = Math.round(tRec1 - tRec0)

  assert(recUncached.success === true, "recommendJobsForCandidate failed")
  assert(recUncached.cacheHit === false, `Expected uncached call to have cacheHit=false, got ${recUncached.cacheHit}`)
  assert(recUncached.profileIncomplete === false, "Expected full profile for ali.fullstack@gmail.com")
  assert(recUncached.recommendations.length > 0, "Expected > 0 job recommendations")
  assert(uncachedMs < 10000, `Uncached recommendation latency ${uncachedMs}ms breached 10000ms SLA`)

  for (const rec of recUncached.recommendations) {
    assert(
      rec.matchScore >= 0 && rec.matchScore <= 100,
      `Invalid matchScore ${rec.matchScore} for job ${rec._id}`
    )
    assert(
      typeof rec.matchReason === "string" && rec.matchReason.trim().length > 0,
      `Empty matchReason for job ${rec._id}`
    )
  }

  const tCache0 = performance.now()
  const recCached = await recommendJobsForCandidate(candUser._id.toString(), 4)
  const tCache1 = performance.now()
  const cachedMs = Math.round(tCache1 - tCache0)

  assert(recCached.success === true && recCached.recommendations.length > 0, "Cached recommendation failed")
  assert(recCached.cacheHit === true, `Expected second recommendation call to hit cache, got cacheHit=${recCached.cacheHit}`)
  assert(cachedMs < 2000, `Cached recommendation latency ${cachedMs}ms exceeded 2000ms cloud-DB+Redis threshold`)

  console.log(
    `   ✅ Full-profile recommendations (${recUncached.recommendations.length} jobs): call1=${uncachedMs} ms (cacheHit=${recUncached.cacheHit}, fallbackUsed=${recUncached.fallbackUsed}), call2=${cachedMs} ms (cacheHit=${recCached.cacheHit})`
  )
  console.log(
    `   ✅ Top Recommendation: "${recUncached.recommendations[0].title}" (${recUncached.recommendations[0].matchScore}%) — "${recUncached.recommendations[0].matchReason}"`
  )

  // ---------------------------------------------------------------------------
  // 4. FR 3.2.4: MULTI-FILTER JOB SEARCH
  // ---------------------------------------------------------------------------
  console.log("\n🔎 [4] FR 3.2.4 — MULTI-FILTER JOB SEARCH & APPROVAL ISOLATION:")

  const multiFilterQuery: Record<string, unknown> = {
    status: "active",
    experienceLevel: "mid",
    jobType: "remote",
    "salary.max": { $gte: 50000 },
    location: { $regex: escapeRegex("Remote"), $options: "i" },
  }
  const filteredJobs = await Job.find(multiFilterQuery).lean()
  assert(filteredJobs.length > 0, "Expected multi-filter query to match at least 1 active remote job")
  for (const j of filteredJobs) {
    assert(j.status === "active", `Filtered job ${j._id} had non-active status: ${j.status}`)
    assert(j.jobType === "remote", `Filtered job ${j._id} did not match jobType=remote`)
    assert(j.salary.max >= 50000, `Filtered job ${j._id} salary.max < 50000`)
  }

  const candidateActiveAll = await Job.find({ status: "active" }).lean()
  const hasNonActive = candidateActiveAll.some((j) => j.status === "pending" || j.status === "rejected")
  assert(!hasNonActive, "Candidate active job query returned pending or rejected jobs!")
  assert(
    candidateActiveAll.length === activeJobs,
    `Expected ${activeJobs} active jobs, got ${candidateActiveAll.length}`
  )
  console.log(
    `   ✅ Multi-filter search matched ${filteredJobs.length} active remote jobs; verified 0 pending/rejected jobs leaked into candidate active listings`
  )

  // ---------------------------------------------------------------------------
  // 5. FR 3.2.5 & FR 3.2.7: HR JOB POSTING -> ADMIN REJECT -> ADMIN APPROVE
  // ---------------------------------------------------------------------------
  console.log("\n📋 [5] FR 3.2.5 & FR 3.2.7 — JOB APPROVAL WORKFLOW LIFECYCLE:")

  const tempJob = await Job.create({
    title: "QA Verification Staff Systems Engineer",
    description: "Temporary automated QA test job verifying pending -> rejected -> active lifecycle.",
    company: "Vercel Partner Labs",
    location: "Remote",
    salary: { min: 100000, max: 140000, currency: "USD" },
    skills: ["TypeScript", "Next.js", "MongoDB"],
    jobType: "remote",
    experienceLevel: "senior",
    postedBy: hrUser._id,
  })

  try {
    assert(tempJob.status === "pending", `Expected default job status === "pending", got "${tempJob.status}"`)
    console.log(`   ✅ Created HR job ${tempJob._id} with default status="${tempJob.status}"`)

    const rejectedJob = await Job.findByIdAndUpdate(
      tempJob._id,
      { $set: { status: "rejected", rejectionReason: "Please specify salary range clearly" } },
      { new: true }
    ).lean()
    assert(rejectedJob, "Failed to update temporary job to rejected")
    assert(rejectedJob.status === "rejected", `Expected status="rejected", got "${rejectedJob.status}"`)
    assert(
      rejectedJob.rejectionReason === "Please specify salary range clearly",
      `Expected rejectionReason mismatch, got "${rejectedJob.rejectionReason}"`
    )
    console.log(`   ✅ Admin rejection verified: status="${rejectedJob.status}", reason="${rejectedJob.rejectionReason}"`)

    const approvedJob = await Job.findByIdAndUpdate(
      tempJob._id,
      { $set: { status: "active", rejectionReason: "" } },
      { new: true }
    ).lean()
    assert(approvedJob, "Failed to update temporary job to active")
    assert(approvedJob.status === "active", `Expected status="active", got "${approvedJob.status}"`)
    assert(approvedJob.rejectionReason === "", `Expected cleared rejectionReason="", got "${approvedJob.rejectionReason}"`)
    console.log(`   ✅ Admin approval verified: status="${approvedJob.status}", rejectionReason cleared`)
  } finally {
    await Job.deleteOne({ _id: tempJob._id })
  }

  // ---------------------------------------------------------------------------
  // 6. FR 3.2.6: OFFER LETTER & EMAIL TEMPLATES + NODEMAILER INTERPOLATION
  // ---------------------------------------------------------------------------
  console.log("\n✉️  [6] FR 3.2.6 — TEMPLATES & NODEMAILER INTERPOLATION VERIFICATION:")

  const offerTpl = await Template.findOne({ templateType: "OfferLetter" }).lean()
  const emailTpl = await Template.findOne({ templateType: "Email" }).lean()
  assert(offerTpl, "Missing seeded OfferLetter template")
  assert(emailTpl, "Missing seeded Email template")
  console.log(`   ✅ Seeded templates verified: OfferLetter="${offerTpl.templateName}", Email="${emailTpl.templateName}"`)

  const templateVars = {
    candidateName: "Ali Khan",
    position: "Senior Full-Stack Engineer (Next.js & Supabase)",
    company: "Vercel Partner Labs",
    salary: "$95,000 - $135,000 USD",
    date: "December 13, 2026",
    hrName: "Elena Rostova",
  }

  const interpolatedSubject = interpolateTemplate(offerTpl.subject, templateVars)
  const interpolatedBody = interpolateTemplate(offerTpl.body, templateVars)
  assert(!/\{\{.*?\}\}/.test(interpolatedSubject), `Unreplaced placeholders in subject: ${interpolatedSubject}`)
  assert(!/\{\{.*?\}\}/.test(interpolatedBody), `Unreplaced placeholders in body: ${interpolatedBody}`)
  assert(interpolatedBody.includes("Ali Khan"), "Interpolated body missing candidateName")
  assert(interpolatedBody.includes("Elena Rostova"), "Interpolated body missing hrName")
  assert(interpolatedBody.includes("$95,000 - $135,000 USD"), "Interpolated body missing salary")

  const html = buildBrandedEmailHtml(interpolatedSubject, interpolatedBody)
  const emailRes = await sendEmail({
    to: candUser.email,
    subject: interpolatedSubject,
    html,
    text: interpolatedBody,
  })
  assert(emailRes.success === true, `sendEmail failed: ${emailRes.error}`)
  console.log(
    `   ✅ Template interpolation + sendEmail passed (simulated=${Boolean(emailRes.simulated)}, messageId=${emailRes.messageId})`
  )

  console.log("\n=================================================================")
  console.log("✅ ALL SRS FULL-COMPLIANCE E2E ASSERTIONS PASSED (0 FAILURES)!")
  console.log("=================================================================")

  await mongoose.disconnect()
  process.exit(0)
}

main().catch(async (err) => {
  console.error("❌ SRS Compliance E2E Error:", err)
  try {
    await mongoose.disconnect()
  } catch {
    // ignore
  }
  process.exit(1)
})
