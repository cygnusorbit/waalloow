import type { ReactNode } from "react";

/** Text with line breaks kept: each line of the field becomes one line on the design. */
export const Lines = ({ text }: { text: string }): ReactNode =>
  text.split("\n").map((line, i) => (i === 0 ? line : [" ", <br key={i} />, line]));
