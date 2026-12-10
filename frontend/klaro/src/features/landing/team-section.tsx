import Image from "next/image";
import { team } from "./team-content";
import styles from "./team-section.module.css";

export default function TeamSection() {
  return (
    <section id="team" className={styles.section} aria-labelledby="team-heading">
      <h2 id="team-heading" className={styles.heading}>
        {team.name}
      </h2>

      <ul className={styles.members} aria-label="Team members">
        {team.members.map(({ name, photo }) => (
          <li key={name} className={styles.card}>
            <div className={styles.portrait}>
              <div className={styles.avatar} aria-hidden="true">
                {!photo && (
                  <span className={styles.monogram}>
                    {name.split(" ").map((part) => part[0]).join("")}
                  </span>
                )}
              </div>

              {photo && (
                <>
                  <div className={styles.photoCircle}>
                    <Image
                      src={photo}
                      alt=""
                      fill
                      sizes="(max-width: 1152px) 33vw, 370px"
                      className={styles.photo}
                    />
                  </div>

                  <div className={styles.photoPopout}>
                    <Image
                      src={photo}
                      alt=""
                      fill
                      sizes="(max-width: 1152px) 33vw, 370px"
                      className={styles.photo}
                    />
                  </div>
                </>
              )}
            </div>

            <h3 className={styles.name}>{name}</h3>
          </li>
        ))}
      </ul>
    </section>
  );
}