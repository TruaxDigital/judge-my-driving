// Every sticker design, in one place. Ids are stored on Sticker.design_id and
// must match TEMPLATES in base44/functions/composeStickerImage.

const ART_BASE = 'https://cdn.jsdelivr.net/gh/TruaxDigital/judge-my-driving@d29729a262739c008d997bd793d1f8f2d5f1d08d';

// qrLeft: left edge of the QR code, as a percentage of the sticker width.
const STANDARD_QR_LEFT = 72.5;

const design = (id, label, audience, file, qrLeft = STANDARD_QR_LEFT) => ({
  id, label, audience, qrLeft, url: `${ART_BASE}/${encodeURIComponent(file)}`,
});

export const DESIGNS = [
  design('tell_my_mom', 'Tell My Mom', 'teen', "How's My Driving. Tell My Mom.svg"),
  design('tell_my_dad', 'Tell My Dad', 'teen', "how's My Driving. Tell My Dad.svg"),
  design('student_driver', 'Student Driver', 'teen', 'Student Driver. Score My Skills.svg'),
  design('go_easy_new', "Go Easy, I'm New", 'teen', "How's My Driving. Go Easy, I'm New.svg"),
  design('new_driver', 'New Driver', 'teen', 'New Driver. Got Feedback.svg'),
  design('tell_my_kids', 'Tell My Kids', 'senior', "How's My Driving. Tell My Kids.svg"),
  design('still_got_it', 'Still Got It?', 'senior', 'Still Got It, Rate My Driving.svg'),
  design('experienced_driver', 'Experienced Driver', 'senior', 'Experienced Driver. Got Feedback.svg', 58.3),
  design('decades_behind_wheel', 'Decades Behind the Wheel', 'senior', 'Decades Behind the Wheel. How Am I Doing.svg'),
  design('company_vehicle', 'Company Vehicle', 'fleet', 'Company Vehicle. Got Feedback.svg'),
  design('our_driver_feedback', "How's Our Driver?", 'fleet', "How's Our Driver. Your Feedback Matters.svg"),
  design('on_the_clock', 'On the Clock', 'fleet', 'On the Clock, On the Record.svg'),
  design('tell_my_boss', 'Tell My Boss', 'fleet', "How's My Driving. Tell My Boss.svg"),
  design('rate_this_driver', 'Rate This Driver', 'any', 'Rate this Driver.svg'),
  design('keeping_roads_safe', 'Keeping Roads Safe', 'any', 'Keeping Roads Safe. Rate this Driver.svg', 55.5),
];

const BY_ID = new Map(DESIGNS.map((d) => [d.id, d]));

export const getDesign = (id) => BY_ID.get(id) || null;

export const AUDIENCE_LABELS = {
  teen: 'New drivers',
  senior: 'Older drivers',
  fleet: 'Work vehicles',
  any: 'Any driver',
};

export const DESIGN_CATEGORIES = Object.entries(AUDIENCE_LABELS).map(([audience, label]) => ({
  label,
  designs: DESIGNS.filter((d) => d.audience === audience),
}));

export const DESIGN_URLS = Object.fromEntries(DESIGNS.map((d) => [d.id, d.url]));
