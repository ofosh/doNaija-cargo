import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { LogoFull } from "../../components/primitives";

/** @param hold Stay put (shown while the session is being restored). */
export function SplashPage({ hold = false }: { hold?: boolean }) {
  const navigate = useNavigate();

  useEffect(() => {
    if (hold) return;
    const timer = setTimeout(() => navigate("/signin", { replace: true }), 1800);
    return () => clearTimeout(timer);
  }, [hold, navigate]);

  return (
    <div className="flex h-full min-h-full flex-col items-center justify-between bg-[#F2F5F3] py-9">
      <div className="flex flex-1 items-center justify-center">
        <div className="max-w-full px-4">
          <LogoFull />
        </div>
      </div>
      <div className="flex flex-col items-center gap-[10px]">
        <div className="flex items-center gap-2">
          <span className="text-subhead font-outfit-bold tracking-[0.52px] text-body">Fast.</span>
          <span className="text-subhead font-outfit-bold tracking-[0.52px] text-body">Secure.</span>
          <span className="text-subhead font-outfit tracking-[0.13px] text-[#6B7280]">Reliable Logistics.</span>
        </div>
        <div className="h-[3px] w-9 overflow-hidden rounded-full bg-[#E5EAE7]">
          <div className="h-[3px] w-[35px] animate-progress rounded-full bg-brand" />
        </div>
        <p className="text-caption font-outfit text-[#A8B5AC]">© {new Date().getFullYear()} D.O Naija Cargo.</p>
      </div>
    </div>
  );
}
