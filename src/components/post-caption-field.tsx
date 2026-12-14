"use client";

import { useState } from "react";

export function PostCaptionField() {
  const [value, setValue] = useState("");

  return (
    <div className="post-caption-field">
      <textarea
        id="post-body"
        name="body"
        placeholder="Share something with your community..."
        maxLength={4000}
        spellCheck={true}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      {value.length >= 3500 && (
        <span
          className={`post-character-count${value.length >= 4000 ? " is-limit" : value.length >= 3800 ? " is-near-limit" : ""}`}
          aria-live="polite"
        >
          {value.length}/4000
        </span>
      )}
    </div>
  );
}
