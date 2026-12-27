/**
 * TR-17 (SET-3): the one-shot beep an alert fires with.
 *
 * Web Audio, no asset file — and every line runs inside try/catch: where
 * AudioContext is missing (jsdom) or blocked (autoplay policy), the call is a
 * no-op and the toast already told the user the alert fired.
 */
const BEEP_HZ = 880;
const BEEP_SECONDS = 0.2;
const BEEP_VOLUME = 0.1;

export function beep(): void {
  try {
    if (typeof AudioContext === "undefined") return; // no Web Audio here
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = BEEP_HZ;
    gain.gain.setValueAtTime(BEEP_VOLUME, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      context.currentTime + BEEP_SECONDS,
    );
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + BEEP_SECONDS);
    oscillator.onended = () => void context.close();
  } catch {
    // audio unavailable — silent by design, the toast carries the message
  }
}
