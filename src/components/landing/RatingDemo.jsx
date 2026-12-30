import React, { useState } from 'react';

const STARS = [1, 2, 3, 4, 5];
const starText = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

// The visitor plays the driver behind, then sees the email the owner gets.
// Everything stays in the browser. The email mirrors submitFeedback.
export default function RatingDemo({ demo }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [concern, setConcern] = useState(false);
  const [sent, setSent] = useState(null);

  const send = (e) => {
    e.preventDefault();
    if (!rating) return;
    setSent({
      rating,
      comment: comment.trim(),
      concern,
      time: new Date().toLocaleString('en-US', { weekday: 'long', hour: 'numeric', minute: '2-digit' }),
    });
  };

  return (
    <section className="jmd-demo" id="try" aria-labelledby="demo-title">
      <div className="jmd-wrap">
        <div className="jmd-section-head">
          <h2 id="demo-title">Try it. You&rsquo;re the car behind.</h2>
          <p>This is the page people see when they scan. Rate {demo.driver} and watch what lands in your inbox.</p>
        </div>
        <div className="jmd-demo-grid">
          <form className="jmd-phone" onSubmit={send}>
            <label htmlFor="demo-rating" className="jmd-phone-title">Rate this driver</label>
            <p className="jmd-phone-sub">{demo.driver}</p>
            <input
              id="demo-rating"
              className="jmd-stars"
              type="range"
              min="0"
              max="5"
              step="1"
              value={rating}
              style={{ '--value': rating }}
              aria-valuetext={rating ? `${rating} out of 5 stars` : 'Not rated'}
              onChange={(e) => setRating(Number(e.target.value))}
            />
            <div className="jmd-chips">
              {demo.comments.map((text) => (
                <button key={text} type="button" aria-pressed={comment === text} onClick={() => setComment(text)}>{text}</button>
              ))}
            </div>
            <label htmlFor="demo-comment" className="jmd-visually-hidden">Comment</label>
            <textarea id="demo-comment" rows="2" maxLength="200" placeholder="Add a comment (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
            {rating > 0 && rating <= 3 && (
              <label className="jmd-check">
                <input type="checkbox" checked={concern} onChange={(e) => setConcern(e.target.checked)} />
                Report a safety concern
              </label>
            )}
            <button type="submit" className="jmd-button" disabled={!rating}>
              {rating ? 'Send rating' : 'Tap a star to start'}
            </button>
            <p className="jmd-fine">Demo only. Nothing is sent or saved.</p>
          </form>

          <div className="jmd-inbox" aria-live="polite">
            <p className="jmd-inbox-bar">Your inbox</p>
            {sent ? (
              <article key={sent.time + sent.rating + sent.comment} className="jmd-email">
                <h3>New driving feedback for {demo.driver}</h3>
                <p className="jmd-email-stars" aria-label={`${sent.rating} out of 5 stars`}>{starText(sent.rating)}</p>
                <dl>
                  <div><dt>Rating</dt><dd>{sent.rating} out of 5</dd></div>
                  {sent.comment && <div><dt>Comment</dt><dd>{sent.comment}</dd></div>}
                  <div><dt>Location</dt><dd>{demo.place}, if the person shares it</dd></div>
                  <div><dt>Time</dt><dd>{sent.time}</dd></div>
                </dl>
                {sent.concern && <p className="jmd-email-concern">Safety concern reported</p>}
                <a className="jmd-button jmd-button-dark" href="#order">{demo.cta}</a>
              </article>
            ) : (
              <div className="jmd-inbox-empty">
                <p className="jmd-email-stars" aria-hidden="true">{STARS.map(() => '☆').join('')}</p>
                <p>No ratings yet. Send one and it shows up here.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
