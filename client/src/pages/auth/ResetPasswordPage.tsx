import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FiLock } from "react-icons/fi";
import { authApi } from "../../api";
import { useAuth } from "../../context/AuthContext";
import { errorMessage } from "../../lib/api";
import { ErrorText, FieldLabel, LogoMark, Screen } from "../../components/primitives";
import { TextField } from "../../components/TextField";
import { Button } from "../../components/Button";

/** Target of the emailed reset link: /reset-password?token=… */
export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const { setUser } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== confirm) return setError("Passwords don't match.");
    setError("");
    setLoading(true);
    try {
      const { user } = await authApi.resetPassword(token, password);
      setUser(user); // signs in; AuthLayout then redirects to Home
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  };

  return (
    <Screen>
      <div className="flex justify-center pb-3">
        <LogoMark />
      </div>
      <h1 className="pt-2 text-largeTitle font-outfit-extrabold text-ink">Choose a new password</h1>
      <p className="pt-2 text-subhead font-outfit text-muted">This signs you out of every other device.</p>

      {!token ? (
        <p className="pt-6 text-subhead font-outfit text-danger">
          This reset link is incomplete. Request a new one from{" "}
          <Link to="/signin" className="font-outfit-bold text-brand">
            Sign In
          </Link>
          .
        </p>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 pt-7">
          <label className="flex flex-col gap-[7px]">
            <FieldLabel>NEW PASSWORD</FieldLabel>
            <TextField icon={<FiLock size={18} />} placeholder="Min. 8 characters" ariaLabel="New password" value={password} onChange={setPassword} type="password" autoComplete="new-password" />
          </label>
          <label className="flex flex-col gap-[7px]">
            <FieldLabel>CONFIRM PASSWORD</FieldLabel>
            <TextField icon={<FiLock size={18} />} placeholder="Re-enter password" ariaLabel="Confirm password" value={confirm} onChange={setConfirm} type="password" autoComplete="new-password" />
          </label>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" label="Update Password" loading={loading} />
        </form>
      )}
    </Screen>
  );
}
