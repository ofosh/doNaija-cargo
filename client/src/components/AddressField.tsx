import { useCallback, useEffect, useRef, useState } from "react";
import { FiCheckCircle, FiMapPin } from "react-icons/fi";
import { placesAutocomplete } from "../api";
import type { PlaceSuggestion } from "../lib/types";
import { Spinner } from "./primitives";

/** One token per field focus; Google bills a session far cheaper than per keystroke. */
function newSessionToken(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const DEBOUNCE_MS = 300;
const MIN_QUERY_LENGTH = 3;

export type AddressValue = {
  address: string;
  /** Set only when a real suggestion was picked; free text leaves it undefined. */
  placeId?: string;
};

export function AddressField({
  placeholder,
  value,
  onChange,
}: {
  placeholder: string;
  value: AddressValue;
  onChange: (value: AddressValue) => void;
}) {
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [focused, setFocused] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const sessionToken = useRef(newSessionToken());
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Guards against an older, slower request overwriting a newer one's results.
  const latestQuery = useRef("");
  const listId = useRef(`addr-${Math.random().toString(36).slice(2)}`).current;

  useEffect(() => () => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
  }, []);

  const search = useCallback((query: string) => {
    latestQuery.current = query;
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    if (query.trim().length < MIN_QUERY_LENGTH) {
      setSuggestions([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    debounceTimer.current = setTimeout(async () => {
      const results = await placesAutocomplete(query, sessionToken.current);
      if (latestQuery.current !== query) return;
      setSuggestions(results);
      setHighlight(-1);
      setSearching(false);
    }, DEBOUNCE_MS);
  }, []);

  const handlePick = (suggestion: PlaceSuggestion) => {
    const address = [suggestion.primaryText, suggestion.secondaryText].filter(Boolean).join(", ");
    onChange({ address, placeId: suggestion.placeId });
    setSuggestions([]);
    latestQuery.current = address;
    sessionToken.current = newSessionToken(); // a token is spent once a place is picked
  };

  const showSuggestions = focused && suggestions.length > 0;

  return (
    <div className="relative">
      <div className="flex items-center gap-3 rounded-xl border-[1.322px] border-border-brand bg-surface px-[15px] py-[13px] focus-within:border-brand">
        <FiMapPin size={18} color="#374151" className="shrink-0" />
        <input
          className="min-w-0 flex-1 bg-transparent text-body font-outfit text-ink outline-none"
          placeholder={placeholder}
          aria-label={placeholder}
          value={value.address}
          role="combobox"
          aria-expanded={showSuggestions}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          onChange={(e) => {
            // Typing after a pick invalidates the placeId.
            onChange({ address: e.target.value });
            search(e.target.value);
          }}
          onFocus={() => {
            setFocused(true);
            sessionToken.current = newSessionToken();
          }}
          // Delayed so a click on a suggestion registers before the list hides.
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          onKeyDown={(e) => {
            if (!showSuggestions) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setHighlight((h) => Math.min(h + 1, suggestions.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setHighlight((h) => Math.max(h - 1, 0));
            } else if (e.key === "Enter" && highlight >= 0) {
              e.preventDefault();
              handlePick(suggestions[highlight]);
            } else if (e.key === "Escape") {
              setSuggestions([]);
            }
          }}
        />
        {searching ? <Spinner size={16} /> : null}
        {value.placeId ? <FiCheckCircle size={16} color="#1B4332" aria-label="Verified address" /> : null}
      </div>

      {showSuggestions ? (
        <ul id={listId} role="listbox" className="absolute inset-x-0 z-20 mt-1 overflow-hidden rounded-xl border-[1.322px] border-border-brand bg-surface shadow-lg">
          {suggestions.map((s, index) => (
            <li key={s.placeId} role="option" aria-selected={index === highlight}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handlePick(s)}
                className={`block w-full px-[15px] py-3 text-left hover:bg-[rgba(27,67,50,0.05)] ${index > 0 ? "border-t-[0.661px] border-[rgba(27,67,50,0.08)]" : ""} ${index === highlight ? "bg-[rgba(27,67,50,0.05)]" : ""}`}
              >
                <span className="block truncate font-outfit-semibold text-[13px] text-ink">{s.primaryText}</span>
                {s.secondaryText ? <span className="block truncate pt-[2px] font-outfit text-[11px] text-muted">{s.secondaryText}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
