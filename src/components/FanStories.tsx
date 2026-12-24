import type { FanReaction } from '../domain/schema.ts';
import styles from './Dashboard.module.css';

const MOOD_LABEL: Record<FanReaction['mood'], string> = {
  furious: 'Furious',
  hopeful: 'Hopeful',
  resigned: 'Resigned',
  'gallows-humour': 'Gallows humour',
};
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });

/** Post-match fan reactions, newest first. Fictional handles and text. */
export function FanStories({ reactions }: { readonly reactions: readonly FanReaction[] }) {
  const ordered = reactions.toSorted((a, b) => b.postedAt.localeCompare(a.postedAt) || a.id.localeCompare(b.id));
  return (
    <section className={styles.card} aria-labelledby="fans-title">
      <h2 id="fans-title" className={styles.cardTitle}>
        Fan reactions
      </h2>
      <ul className={styles.stories}>
        {ordered.map((reaction) => (
          <li key={reaction.id}>
            <article className={styles.story} aria-label={`${reaction.author}, matchday ${reaction.matchday}`}>
              <p className={styles.storyMeta}>
                <strong>{reaction.author}</strong> · matchday {reaction.matchday} ·{' '}
                <time dateTime={reaction.postedAt}>{dateFormat.format(new Date(reaction.postedAt))}</time>
                <span className={styles.mood} data-mood={reaction.mood}>
                  {MOOD_LABEL[reaction.mood]}
                </span>
              </p>
              <p className={styles.storyText}>{reaction.text}</p>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}
