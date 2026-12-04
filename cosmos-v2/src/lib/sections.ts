/**
 * Which parts of the closing are on the page for now (the client's call, 26 Nov 2026). Set any back to true to
 * bring it back: the journal teaser, the launch list (its email form, the header's "Launch list" button and the
 * range's "Notify me"), and the footer (the big wordmark in the night meadow, and the small print).
 * Science, Numbers and Dosing are hidden in `app/page.tsx`.
 */
export const SHOW_JOURNAL = false;
export const SHOW_LAUNCH_LIST = false;
export const SHOW_FOOTER = false;
/** the Cannabis in India story (its words are a draft until Cosmos confirms every fact; set false to leave it out) */
export const SHOW_STORY = false;
/** the range of pouches */
export const SHOW_RANGE = false;
/** The Art of Microdosing, after the range (the client's request, 2 Dec 2026) */
export const SHOW_MICRODOSING = false;
/** Contact, after the manifesto: the user's motionsites prompt, with the leaf held by the figure (2 Dec 2026) */
export const SHOW_CONTACT = false;
/** The range as a fly-in over a floating moss island, after the manifesto: the user's Mossline prompt, in place of
 * the contact page (2 Dec 2026) */
export const SHOW_ORBIT = true;
/** The gaze, between the hero and the manifesto: a backlit profile, a push into her eye, and out into space (the
 * user's reference video, 3 Dec 2026). Taken off the page at the user's ask the same day; set true to bring it back. */
export const SHOW_GAZE = false;
/** For now the page ends at the manifesto's last screen (the user's call, 2 Dec 2026): the story, the range and
 * microdosing are switched off above, and the manifesto holds its last line instead of fading out. Set them back
 * to true to bring them back. */
export const MANIFESTO_IS_LAST = !SHOW_STORY && !SHOW_RANGE && !SHOW_MICRODOSING && !SHOW_CONTACT && !SHOW_ORBIT && !SHOW_JOURNAL && !SHOW_LAUNCH_LIST && !SHOW_FOOTER;
/** nothing follows the range: it holds its last product instead of fading out */
export const RANGE_IS_LAST = !SHOW_JOURNAL && !SHOW_LAUNCH_LIST && !SHOW_FOOTER && !SHOW_MICRODOSING && !SHOW_CONTACT && !SHOW_ORBIT;
