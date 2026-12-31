"use client";

export function SpeakButton({
  text: _text,
  compact: _compact = false,
  className: _className = "",
}: {
  text: string;
  compact?: boolean;
  className?: string;
}) {
  // Voice output is disabled so all 5 Nigerian languages (EN, Pidgin, Hausa, Yoruba, Igbo) remain 100% consistent.
  return null;
}
