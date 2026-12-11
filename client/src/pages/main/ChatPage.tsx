import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FiPhone, FiSend } from "react-icons/fi";
import { useChat } from "../../context/ChatContext";
import { useRide } from "../../hooks/data";
import { errorMessage } from "../../lib/api";
import { BackButton } from "../../components/primitives";

export function ChatPage() {
  const { rideId = "" } = useParams();
  const navigate = useNavigate();
  const { ride } = useRide(rideId);
  const rider = ride?.rider;
  const { messages, sendMessage, markRead, openThread } = useChat();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    openThread(rideId);
  }, [openThread, rideId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    markRead();
  }, [messages.length, markRead]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    setError("");
    try {
      await sendMessage(text);
    } catch (err) {
      setDraft(text);
      setError(errorMessage(err, "Couldn't send that message."));
    }
  };

  const riderName = rider?.name ?? "Your rider";

  return (
    <div className="mx-auto flex w-full flex-1 flex-col bg-white desk:max-w-[760px]">
      <header className="flex items-center gap-3 border-b-[0.661px] border-border-brand px-4 py-3">
        <BackButton onClick={() => navigate(`/ride/${rideId}`)} size={36} />
        <span className="flex size-9 items-center justify-center rounded-full bg-surface text-[18px]" aria-hidden>
          🧑🏾
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-outfit-bold text-[15px] text-ink">{riderName}</p>
          <p className="flex items-center gap-1">
            <span className="size-[6px] rounded-full bg-[#22C55E]" />
            <span className="font-outfit text-[11px] text-muted">Online{rider ? ` · ${rider.vehicle}` : ""}</span>
          </p>
        </div>
        {rider?.phone ? (
          <a href={`tel:${rider.phone}`} className="flex size-9 items-center justify-center rounded-xl bg-[#EEF1EF]" aria-label={`Call ${riderName}`}>
            <FiPhone size={17} color="#1B4332" />
          </a>
        ) : null}
      </header>

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4" role="log" aria-live="polite">
        {messages.length === 0 ? (
          <p className="pt-8 text-center font-outfit text-[12.5px] text-muted">Messages you send here go straight to your rider.</p>
        ) : null}
        {messages.map((m) => {
          const mine = m.from === "me";
          return (
            <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-[10px] ${mine ? "rounded-br-sm bg-brand" : "rounded-bl-sm bg-surface"}`}>
                <p className={`whitespace-pre-wrap break-words font-outfit text-[14px] ${mine ? "text-white" : "text-ink"}`}>{m.text}</p>
              </div>
              <span className="mt-1 font-outfit text-[10px] text-muted">{m.time}</span>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {error ? <p className="px-4 pb-1 font-outfit-semibold text-[12px] text-danger">{error}</p> : null}
      <form onSubmit={handleSend} className="flex items-center gap-2 border-t-[0.661px] border-border-brand px-4 py-3">
        <div className="flex flex-1 items-center rounded-2xl border-[1.322px] border-border-brand bg-surface px-4 py-[10px]">
          <input
            className="min-w-0 flex-1 bg-transparent font-outfit text-[14px] text-ink outline-none"
            placeholder={`Message ${riderName.split(" ")[0]}…`}
            aria-label="Message"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            enterKeyHint="send"
            maxLength={2000}
          />
        </div>
        <button
          type="submit"
          disabled={!draft.trim()}
          aria-label="Send"
          className={`flex size-11 shrink-0 items-center justify-center rounded-full ${draft.trim() ? "bg-brand" : "bg-border"}`}
        >
          <FiSend size={18} color={draft.trim() ? "#fff" : "#9CA3AF"} />
        </button>
      </form>
    </div>
  );
}
