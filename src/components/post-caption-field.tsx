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
      <span className="post-character-count" aria-live="polite">
        {value.length}/4000
      </span>
    </div>
  );
}
