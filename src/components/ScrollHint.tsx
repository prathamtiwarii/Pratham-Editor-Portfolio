import { CaretDown } from "@phosphor-icons/react";
import { site } from "../content";
import "../styles/opening.css";

/** Says that the page goes on below the film. A press goes there. */
export const ScrollHint = ({ to }: { to: () => number }) => (
  <button className="showreel__down" data-cursor="link" onClick={() => window.scrollTo({ top: to() })}>
    <span>{site.showreel.down}</span><CaretDown size={16} weight="bold" />
  </button>
);
