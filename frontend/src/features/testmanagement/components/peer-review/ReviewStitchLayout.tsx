import { MainLayout } from "@/shared/components/layout/MainLayout";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { ShieldCheck as ShieldIcon, Archive, Bell, BookOpen, ChartNoAxesCombined, ChevronRight, CircleHelp, GraduationCap, Menu, MessageSquareText, Star, UserRound, UsersRound, X } from "lucide-react";
import type { ReactNode } from "react";
import type { RootState } from "@/shared/auth/store/store";
import { useRoleSwitch } from "@/shared/auth/context/RoleSwitchContext";
import { ReviewGuideDialog } from "./ReviewPreviewDialogs";
import "./review-stitch.css";

/** Live review pages share the application navigation; previews keep their standalone shell. */
export function ReviewStitchLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  if (pathname.startsWith("/preview/")) return <ReviewPreviewLayout>{children}</ReviewPreviewLayout>;
  return <MainLayout pathName={{ "peer-reviews": "Reviews", "my-assignments": "Assigned reviews", instructor: "Instructor grading" }}>
    <div className="review-stitch-shell review-app-shell min-w-0 flex-1 bg-[#f8f9ff] text-[#0b1c30]">{children}</div>
  </MainLayout>;
}

function ReviewPreviewLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const preview = location.pathname.startsWith("/preview/");
  const list = preview ? "/preview/assigned-reviews" : "/peer-reviews/my-assignments";
  const admin = preview ? "/preview/peer-review-assignments" : "/peer-reviews/assignments";
  const questionRubrics = preview ? "/preview/question-rubrics" : "/question-rubrics";
  const isQuestionRubricsActive = location.pathname.startsWith("/preview/rubrics")
    || location.pathname.startsWith("/preview/question-rubrics")
    || location.pathname.startsWith("/question-rubrics");
  const { activeRole } = useRoleSwitch();
  const isStudent = activeRole === "STUDENT" || activeRole === "TRAINEE";
  const isTeacher = activeRole === "TEACHER" || activeRole === "INSTRUCTOR";
  const auth = useSelector((state: RootState) => state.auth);
  const [menuOpen, setMenuOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const fullName = [auth.firstName, auth.lastName].filter(Boolean).join(" ") || "Preview";
  const linkClass = "flex items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium text-[#444653] transition-colors hover:bg-[#eff4ff] hover:text-[#0b1c30]";
  return <div className="review-stitch-shell min-h-screen bg-[#f8f9ff] text-[#0b1c30]">
    {menuOpen && <button className="fixed inset-0 z-40 bg-slate-950/30 lg:hidden" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}
    <aside className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col justify-between bg-white shadow-[0_1px_8px_rgba(0,0,0,0.04)] transition-transform lg:translate-x-0 ${menuOpen ? "translate-x-0" : "-translate-x-full"}`} aria-label="Review navigation">
      <div className="flex-1 overflow-y-auto">
        <div className="flex h-16 items-center gap-2 px-6"><span className="flex size-9 items-center justify-center rounded-lg bg-[#1e40af] text-white shadow-sm"><span className="text-sm font-bold">FA</span></span><div><p className="text-lg font-semibold tracking-tight text-[#00288e]">FAMS S26</p><p className="font-mono text-[11px] tracking-wider text-[#444653]">FAMS S26 PORTAL</p></div><button aria-label="Close menu" className="ml-auto lg:hidden" onClick={() => setMenuOpen(false)}><X className="size-5" /></button></div>
        <div className="px-4 py-2"><div className="flex items-center justify-between rounded bg-[#eff4ff] px-2 py-1 text-[11px]"><span className="flex items-center gap-1.5 uppercase"><span className="size-2 rounded-full bg-[#5bcf9e]" />EXM-012 Review Portal</span><span className="font-semibold text-[#00288e]">{preview ? "Preview" : "LMS"}</span></div></div>
        <nav className="mt-1 space-y-1 px-4">
          <p className="px-2 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-[#444653]">Reviews</p>
          {isTeacher && <Link className={linkClass} to={admin}><ChartNoAxesCombined className="size-5 shrink-0" />Review management</Link>}
          <Link className={linkClass} to="/question-banks"><Archive className="size-5 shrink-0" />Question banks</Link>
          {!isStudent && <Link className={`${linkClass} ${isQuestionRubricsActive ? "bg-blue-800 text-white hover:bg-blue-900 hover:text-white" : ""}`} to={questionRubrics} onClick={() => setMenuOpen(false)} aria-current={isQuestionRubricsActive ? "page" : undefined}><BookOpen className="size-5 shrink-0" />Question rubrics</Link>}
          {!isTeacher && activeRole !== "ADMIN" && <button className={`${linkClass} w-full text-left`} onClick={() => setGuideOpen(true)}><BookOpen className="size-5 shrink-0" />Rubric standards</button>}
          {isStudent && <>
          <p className="px-2 pb-1 pt-4 text-[11px] font-bold uppercase tracking-wider text-[#444653]">Student</p>
          <Link className={linkClass} to={list} onClick={() => setMenuOpen(false)} aria-current={!location.search ? "page" : undefined}><MessageSquareText className="size-5 shrink-0" />Assigned reviews</Link>
          <Link className={linkClass} to={`${list}?status=SUBMITTED`} onClick={() => setMenuOpen(false)} aria-current={location.search.includes("SUBMITTED") ? "page" : undefined}><Star className="size-5 shrink-0" />Review results</Link>
          <span className={linkClass} aria-disabled="true" title="Classes are managed by the Course module"><GraduationCap className="size-5 shrink-0" />My classes</span>
          </>}
        {isTeacher && <Link className={linkClass} to="/peer-reviews/instructor" onClick={() => setMenuOpen(false)}><ShieldIcon />Instructor grading and approvals</Link>}
        </nav>
      </div>
      <div className="space-y-1 p-4 shadow-[0_-1px_6px_rgba(0,0,0,0.02)]"><button className="flex w-full items-center gap-3 rounded px-2 py-2 text-xs text-[#444653] hover:bg-[#eff4ff]" onClick={() => setGuideOpen(true)}><CircleHelp className="size-4" />Help & documentation</button><div className="flex justify-between px-2 pt-1 font-mono text-[11px] text-[#757684]"><span>FAMS S26</span><span>EXM-012</span></div></div>
    </aside>
    <header className="fixed left-0 right-0 top-0 z-30 flex h-16 items-center justify-between gap-4 bg-[#f8f9ff]/90 px-4 shadow-[0_1px_8px_rgba(0,0,0,0.04)] backdrop-blur-xl sm:px-6 lg:left-72">
      <div className="flex min-w-0 items-center gap-3"><button className="lg:hidden" aria-label="Open menu" onClick={() => setMenuOpen(true)}><Menu className="size-5" /></button><div className="flex min-w-0 items-center gap-1 text-xs"><span className="whitespace-nowrap font-semibold">FAMS S26</span><ChevronRight className="size-4 shrink-0 text-[#757684]" /><span className="truncate font-medium text-[#00288e]">EXM-012 Exam & Assessment</span></div></div>
      <div className="flex shrink-0 items-center gap-4"><nav className="hidden items-center gap-1 rounded-lg bg-[#eff4ff] p-1 sm:flex" aria-label="Review pages">{isTeacher && <Link to={admin} className="flex items-center gap-1.5 rounded bg-white px-2 py-1 text-xs font-medium text-[#00288e] shadow-sm"><UsersRound className="size-4" />Teacher</Link>}{isStudent && <Link to={list} className="flex items-center gap-1.5 rounded px-2 py-1 text-xs text-[#444653]"><UserRound className="size-4" />Student</Link>}</nav><span aria-hidden="true" className="hidden size-9 items-center justify-center rounded-lg bg-white text-[#444653] shadow-sm md:flex"><Bell className="size-5" /></span><span className="hidden h-6 w-px bg-[#e5eeff] md:block" /><Link to="/profile" className="flex items-center gap-2"><div className="hidden text-right text-xs md:block"><p>{fullName}</p><p className="text-[11px] text-[#444653]">{activeRole || auth.role || ""}</p></div><span className="flex size-8 items-center justify-center rounded-full bg-[#00288e] text-white"><UserRound className="size-4" /></span></Link></div>
    </header>
    <main className="min-h-screen px-4 pb-6 pt-16 sm:px-6 lg:ml-72">{children}</main>
    <ReviewGuideDialog open={guideOpen} onOpenChange={setGuideOpen} />
  </div>;
}
