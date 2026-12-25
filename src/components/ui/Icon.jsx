const paths = {
  copy: "M8 8h12v13H8zM4 16V3h11",
  check: "m4 12 5 5L20 6",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
  down: "m6 9 6 6 6-6",
  plus: "M5 12h14M12 5v14",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6m0-10v.5",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  diagonal: "M5 19 19 5M6 5h13v13",
  guide: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14",
  pulse: "M1 12h5l3.5-9L15 21l3-9h5",
  books: "M3 4v16M7 4v16M11 7v13M15 4l6 15",
  shield: "M12 2c-2 2-6 3-9 4 0 8 2 13 9 16 7-3 9-8 9-16-3-1-7-2-9-4ZM8.5 12l2.4 2.4L16 9",
  menu: "M3 8h18M3 16h18",
  close: "m5 5 14 14M5 19 19 5",
};

/** @param {{name: keyof typeof paths, size?: number}} props */
export default function Icon({ name, size = 20 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className="ui-icon">
      <path d={paths[name]} />
    </svg>
  );
}
