import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { FiLock, FiMail, FiPhone, FiUser } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";
import { errorMessage } from "../../lib/api";
import { Divider, ErrorText, FieldLabel, LogoMark, Screen } from "../../components/primitives";
import { TextField } from "../../components/TextField";
import { Button } from "../../components/Button";
import { GoogleIcon } from "../../components/illustrations";

export function SignUpPage() {
  const { signUp, signInWithGoogle } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  const handleCreateAccount = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!fullName.trim() || !email.trim() || !phone.trim() || !password || !confirmPassword) {
      setError("Please fill in every field.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await signUp({ fullName: fullName.trim(), email: email.trim(), phone: phone.trim(), password });
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  };

  // Google creates the account on first use, so sign-up reuses sign-in.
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

  return (
    <Screen>
      <div className="flex justify-center pb-3">
        <LogoMark />
      </div>

      <div className="pt-2">
        <h1 className="text-largeTitle font-outfit-extrabold text-ink">Create Account</h1>
        <p className="pt-1 text-subhead font-outfit text-muted">Join D.O Naija Cargo and start shipping smarter.</p>
      </div>

      <form onSubmit={handleCreateAccount} noValidate>
        <div className="flex flex-col gap-4 pt-6">
          <label className="flex flex-col gap-[7px]">
            <FieldLabel>FULL NAME</FieldLabel>
            <TextField icon={<FiUser size={18} />} placeholder="e.g. Adebayo Okafor" ariaLabel="Full name" value={fullName} onChange={setFullName} autoCapitalize="words" autoComplete="name" />
          </label>
          <label className="flex flex-col gap-[7px]">
            <FieldLabel>EMAIL ADDRESS</FieldLabel>
            <TextField icon={<FiMail size={18} />} placeholder="you@example.com" ariaLabel="Email address" value={email} onChange={setEmail} type="email" autoComplete="email" />
          </label>
          <label className="flex flex-col gap-[7px]">
            <FieldLabel>PHONE NUMBER</FieldLabel>
            <TextField icon={<FiPhone size={18} />} placeholder="+234 800 000 0000" ariaLabel="Phone number" value={phone} onChange={setPhone} type="tel" autoComplete="tel" />
          </label>
          <label className="flex flex-col gap-[7px]">
            <FieldLabel>PASSWORD</FieldLabel>
            <TextField icon={<FiLock size={18} />} placeholder="Min. 8 characters" ariaLabel="Password" value={password} onChange={setPassword} type="password" autoComplete="new-password" />
          </label>
          <label className="flex flex-col gap-[7px]">
            <FieldLabel>CONFIRM PASSWORD</FieldLabel>
            <TextField icon={<FiLock size={18} />} placeholder="Re-enter password" ariaLabel="Confirm password" value={confirmPassword} onChange={setConfirmPassword} type="password" autoComplete="new-password" />
          </label>
        </div>

        <div className="my-5 rounded-xl border-[0.661px] border-[rgba(27,67,50,0.08)] bg-[#EEF1EF] px-[13px] py-[11px]">
          <p className="text-footnote font-outfit text-muted">
            By creating an account, you agree to our <span className="font-outfit-bold text-brand">Terms of Service</span> and{" "}
            <span className="font-outfit-bold text-brand">Privacy Policy</span>.
          </p>
        </div>

        <ErrorText className="pb-3">{error}</ErrorText>

        <Button type="submit" label="Create Account" loading={loading} />
      </form>

      <div className="py-6">
        <Divider label="Or continue with" />
      </div>

      <Button label="Continue with Google" variant="white" icon={<GoogleIcon size={20} />} onClick={handleGoogle} loading={googleLoading} />

      <div className="flex items-center justify-center gap-[6px] pt-5">
        <span className="text-subhead font-outfit text-muted">Already have an account?</span>
        <Link to="/signin" className="text-subhead font-outfit-bold text-brand">
          Sign In
        </Link>
      </div>
    </Screen>
  );
}
