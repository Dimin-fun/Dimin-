export const sections = /** @type {const} */ ([
  {
    href: "/monitor",
    name: "Monitor",
    description: "Follow changes across model releases.",
    icon: "pulse",
  },
  {
    href: "/library",
    name: "Library",
    description: "Explore models, versions and files.",
    icon: "books",
  },
  {
    href: "/verify",
    name: "Verify",
    description: "Check a file against its source.",
    icon: "shield",
  },
]);

export const navigation = [
  { href: "/", name: "Overview" },
  ...sections,
  { href: "/docs", name: "Docs" },
];
