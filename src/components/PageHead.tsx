import styles from "./page-head.module.css";

export function PageHead({
  title,
  kicker,
  children,
}: {
  title: string;
  /** A short line of context above or under the title, e.g. the date. Not an eyebrow label. */
  kicker?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={styles.head}>
      <div>
        {kicker ? <p className="muted">{kicker}</p> : null}
        <h1 className={styles.title}>{title}</h1>
      </div>
      {children ? <div className={styles.actions}>{children}</div> : null}
    </div>
  );
}
