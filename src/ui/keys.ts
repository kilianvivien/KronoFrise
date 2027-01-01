/** Le clavier qu'on a sous les mains : ⌘ et ⌥ chez Apple, Ctrl et Alt ailleurs. */
export const isMac = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform);

/** Un texte écrit avec les signes du Mac, tel qu'il se lit sur ce clavier. */
export function keys(text: string, mac = isMac): string {
  if (mac) return text;
  return text.replace(/⇧(?=\S)/g, 'Maj+').replace(/(Maj\+)?⌘(?=\S)/g, (_, shift?: string) => `Ctrl+${shift ?? ''}`).replaceAll('⌘', 'Ctrl').replaceAll('⌥', 'Alt');
}
