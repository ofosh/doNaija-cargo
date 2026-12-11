import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { FiCheck, FiLock, FiMail } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";
import { errorMessage } from "../../lib/api";
import { Divider, ErrorText, FieldLabel, LogoMark, Screen } from "../../components/primitives";
import { TextField } from "../../components/TextField";
import { Button } from "../../components/Button";
import { Sheet } from "../../components/Sheet";
import { GoogleIcon } from "../../components/illustrations";

export function SignInPage() {
  const { signIn, signInWithGoogle, resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [googleLoading, setGoogleLoading] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState("");

  const canSubmit = email.trim().length > 0 && password.length > 0;

  const handleSignIn = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!canSubmit) return;
    setError("");
    setLoading(true);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError("");
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const closeForgot = () => {
    setForgotOpen(false);
    setResetSent(false);
    setResetEmail("");
    setResetError("");
  };

  const handleReset = async () => {
    setResetError("");
    setResetLoading(true);
    try {
      await resetPassword(resetEmail.trim());
      setResetSent(true);
    } catch (err) {
      setResetError(errorMessage(err));
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <Screen>
      <div className="flex justify-center pb-3">
        <LogoMark />
      </div>

      <div className="pt-2">
        <h1 className="text-largeTitle font-outfit-extrabold text-ink">Welcome Back!</h1>
        <p className="pt-2 text-subhead font-outfit text-muted">Sign in to manage your shipments and dispatch rides.</p>
      </div>

      <form onSubmit={handleSignIn} noValidate>
        <div className="flex flex-col gap-4 pt-7">
          <label className="flex flex-col gap-[7px]">
            <FieldLabel>EMAIL ADDRESS</FieldLabel>
            <TextField icon={<FiMail size={18} />} placeholder="you@example.com" ariaLabel="Email address" value={email} onChange={setEmail} type="email" autoComplete="email" />
          </label>
          <label className="flex flex-col gap-[7px]">
            <FieldLabel>PASSWORD</FieldLabel>
            <TextField icon={<FiLock size={18} />} placeholder="Enter your password" ariaLabel="Password" value={password} onChange={setPassword} type="password" autoComplete="current-password" />
          </label>
        </div>

        <div className="flex justify-end py-3">
          <button type="button" onClick={() => setForgotOpen(true)} className="text-footnote font-outfit-semibold text-brand">
            Forgot Password?
          </button>
        </div>

        <ErrorText className="pb-3">{error}</ErrorText>

        <div className="pt-3">
          <Button type="submit" label="Sign In" loading={loading} disabled={!canSubmit} />
        </div>
      </form>

      <div className="py-6">
        <Divider label="Or continue with" />
      </div>

      <Button label="Continue with Google" variant="white" icon={<GoogleIcon size={20} />} onClick={handleGoogle} loading={googleLoading} />

      <div className="flex items-center justify-center gap-[6px] pt-7">
        <span className="text-subhead font-outfit text-muted">Don't have an account?</span>
        <Link to="/signup" className="text-subhead font-outfit-bold text-brand">
          Sign Up
        </Link>
      </div>

      <Sheet open={forgotOpen} onClose={closeForgot} label="Reset your password">
        {resetSent ? (
          <div className="flex flex-col items-center py-2">
            <div className="mb-3 flex size-14 items-center justify-center rounded-full bg-[rgba(27,67,50,0.08)]">
              <FiCheck size={24} color="#1B4332" />
            </div>
            <h2 className="pb-1 text-headline font-outfit-semibold text-ink">Check your email</h2>
            <p className="pb-5 text-center text-subhead font-outfit text-muted">
              If an account exists for {resetEmail || "that address"}, a reset link is on its way.
            </p>
            <Button label="Done" onClick={closeForgot} />
          </div>
        ) : (
          <>
            <h2 className="pb-1 text-headline font-outfit-semibold text-ink">Reset your password</h2>
            <p className="pb-4 text-subhead font-outfit text-muted">Enter the email on your account and we'll send a reset link.</p>
            <TextField icon={<FiMail size={18} />} placeholder="you@example.com" ariaLabel="Email address" value={resetEmail} onChange={setResetEmail} type="email" autoComplete="email" onEnter={handleReset} />
            {resetError ? <p className="pt-3 text-footnote font-outfit-semibold text-danger">{resetError}</p> : null}
            <div className="pt-4">
              <Button label="Send Reset Link" onClick={handleReset} loading={resetLoading} disabled={!resetEmail.trim()} />
            </div>
          </>
        )}
      </Sheet>
    </Screen>
  );
}
