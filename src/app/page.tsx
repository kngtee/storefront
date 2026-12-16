import Link from "next/link";
import { Awning } from "@/components/Awning";
import { getSession } from "@/server/session";
import styles from "./home.module.css";

export default async function Home() {
  const session = await getSession();
  return (
    <div className={styles.page}>
      <Awning color="#0E5A63" />
      <main className={styles.main}>
        <div className={styles.sign}>
          <h1 className={styles.title}>Storefront</h1>
          <p className={styles.lede}>
            A shopfront on the internet for your shop on the street. Put your products on the shelves, share each one on
            WhatsApp, and keep the stock, sales, money, customers and deliveries in one book.
          </p>
        </div>
        <div className={styles.actions}>
          {session ? (
            <Link className="btn btn-primary" href="/manage">
              Go to my shop
            </Link>
          ) : (
            <>
              <Link className="btn btn-primary" href="/sign-up">
                Open a shop
              </Link>
              <Link className={styles.light} href="/sign-in">
                I already have a shop
              </Link>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
