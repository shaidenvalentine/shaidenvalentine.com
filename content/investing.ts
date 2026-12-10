// Selected investments.

export interface PortfolioCo {
  name: string;
  /** Short, editable descriptor. TODO: confirm exact wording with Shaiden. */
  tag: string;
  href?: string;
}

export const investing = {
  eyebrow: "Investments",
  headline: "My investments.",
  sub: "A few companies I have invested in along the way.",
  portfolio: [
    { name: "Next Life Sciences", tag: "Rewriting reproductive choice", href: "https://nextlifesciences.com" },
    { name: "Space Campers", tag: "Frontier living, untethered", href: "https://spacecampers.com" },
  ] as PortfolioCo[],
  note: "+ a few more, and some I can't name yet.",
};
