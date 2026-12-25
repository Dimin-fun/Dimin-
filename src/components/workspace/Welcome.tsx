import s from "@/app/workspace/Workspace.module.css";
import Icon from "@/components/ui/Icon";
export default function Welcome({
  send,
  compare,
}: {
  send: (question: string) => void;
  compare: () => void;
}) {
  return (
    <div className={s.welcome}>
      <svg
        width="144"
        height="106"
        viewBox="0 0 144 106"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth=".85"
      >
        <circle cx="72" cy="52" r="49" strokeDasharray="1 5" />
        <path d="M9 94H135M69 87C92 59 58 55 61 30M74 70Q84 51 111 43" />
        {Array.from({ length: 13 }, (_, i) => (
          <g key={i}>
            <path
              d={
                "M71 64Q" +
                (33 + i * 4) +
                " " +
                (52 - i * 3.2) +
                " 39 13Q" +
                (65 + i * 1.8) +
                " " +
                (26 + i * 2.2) +
                " 71 64"
              }
            />
            <path
              d={
                "M80 61Q" +
                (83 + i * 1.9) +
                " " +
                (32 + i * 2.8) +
                " 123 33Q" +
                (105 + i * 1.25) +
                " " +
                (48 + i * 1.7) +
                " 80 61"
              }
            />
          </g>
        ))}
        <circle cx="69" cy="88" r="3.5" fill="var(--energy)" />
      </svg>
      <h2>
        What would you
        <br />
        like to explore?
      </h2>
      <p>Start with a question or choose a release.</p>
      <div className={s.examples}>
        <button onClick={() => send("List models")}>
          <Icon name="books" />
          Explore models
        </button>
        <button onClick={compare}>
          <Icon name="pulse" />
          Compare revisions
        </button>
        <button onClick={() => send("Explain verification")}>
          <Icon name="shield" />
          Explain verification
        </button>
      </div>
    </div>
  );
}
