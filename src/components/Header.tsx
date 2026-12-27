import { List, X } from "@phosphor-icons/react";
import { useLayoutEffect, useRef, useState } from "react";
import { nav, site } from "../content";
import { ScrollTrigger } from "../lib/motion";
import "../styles/header.css";

export function Header() {
  const bar = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useLayoutEffect(() => {
    // Steps aside while reading down, returns on the way up.
    const trigger = ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: (self) => {
        const past = self.scroll() > window.innerHeight * 0.6;
        bar.current?.classList.toggle("is-solid", past);
        bar.current?.classList.toggle("is-away", past && self.direction === 1);
      },
    });
    return () => trigger.kill();
  }, []);

  const openMenu = () => {
    menu.current?.showModal();
    setMenuOpen(true);
  };
  const closeMenu = () => menu.current?.close();

  return (
    <header className="header" ref={bar}>
      <a className="header__name" href="#top">{site.fullName}</a>
      <nav className="header__nav" aria-label="Main">
        {nav.map((item) => (
          <a key={item.href} href={item.href} data-magnet>{item.label}</a>
        ))}
      </nav>
      <button className="header__menu" onClick={openMenu} aria-expanded={menuOpen} aria-label="Open menu">
        <List size={26} weight="light" />
      </button>
      <dialog className="menu" ref={menu} aria-label="Menu" onClose={() => setMenuOpen(false)}>
        <button className="menu__close" onClick={closeMenu} aria-label="Close menu">
          <X size={26} weight="light" />
        </button>
        <nav aria-label="Mobile">
          {nav.map((item) => (
            <a key={item.href} href={item.href} onClick={closeMenu}>{item.label}</a>
          ))}
        </nav>
      </dialog>
    </header>
  );
}
