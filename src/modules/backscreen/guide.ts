export type CallApp = { key: string; name: string; steps: string[]; loopNote: string };

/** Built-in setup help. It works without any AI, and the assistant adds answers to specific questions. */
export const CALL_APPS: CallApp[] = [
  {
    key: "zoom",
    name: "Zoom",
    steps: ["Open Zoom and click your profile picture, then Settings.", "Choose Backgrounds & Effects.", "Click the + button and pick Add Image or Add Video.", "Select the file you downloaded and click it to turn it on."],
    loopNote: "Zoom accepts MP4 videos as virtual backgrounds. Tick \"I have a green screen\" only if you really have one.",
  },
  {
    key: "teams",
    name: "Microsoft Teams",
    steps: ["Before joining, click Effects and avatars, then Video effects.", "Choose Add new under Backgrounds.", "Pick your downloaded image and select it.", "Join the call."],
    loopNote: "Teams uses still images for custom backgrounds, so use the image there.",
  },
  {
    key: "meet",
    name: "Google Meet",
    steps: ["Before joining, click Apply visual effects.", "Under Backgrounds, click Upload a background image.", "Pick your downloaded image.", "Join the call."],
    loopNote: "Meet uses still images for custom backgrounds, so use the image there.",
  },
];

export const getCallApp = (key: string): CallApp => CALL_APPS.find((a) => a.key === key) ?? CALL_APPS[0];
