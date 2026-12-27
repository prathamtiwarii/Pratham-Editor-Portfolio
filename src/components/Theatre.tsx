import { CaretLeft, CaretRight, X } from "@phosphor-icons/react";
import { useLayoutEffect, useRef } from "react";
import { posterOf, videoOf, type Project } from "../content";
import { Player } from "./Player";
import "../styles/theatre.css";

type Props = { project: Project; onClose: () => void; onStep: (by: number) => void };

export function Theatre({ project, onClose, onStep }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    // Native dialog: keeps focus inside and returns it to the thumbnail.
    const el = dialog.current!;
    el.showModal();
    document.documentElement.classList.add("is-locked");
    return () => {
      document.documentElement.classList.remove("is-locked");
      el.close();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className={`theatre theatre--${project.format}`}
      aria-label={project.title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      <button className="theatre__close" data-magnet onClick={onClose} aria-label="Close">
        <X size={26} weight="light" />
      </button>
      <Player
        key={project.slug}
        src={videoOf(project)}
        poster={posterOf(project)}
        title={project.title}
        format={project.format}
        duration={project.duration}
        frameClass="theatre__frame"
        globalKeys
      />
      <div className="theatre__text">
        <div>
          <h2>{project.title}</h2>
          <p>{project.description}</p>
        </div>
        <div className="theatre__step">
          <button onClick={() => onStep(-1)} aria-label="Previous project"><CaretLeft size={24} weight="light" /></button>
          <button onClick={() => onStep(1)} aria-label="Next project"><CaretRight size={24} weight="light" /></button>
        </div>
      </div>
    </dialog>
  );
}
