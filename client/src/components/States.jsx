export const Loading = () => (
  <p className="state" role="status">
    Loading…
  </p>
);

export const Empty = ({ children }) => <p className="state">{children}</p>;

export const ErrorState = ({ message, onRetry }) => (
  <div className="state error-text" role="alert">
    <p>{message}</p>
    <button className="secondary" onClick={onRetry}>
      Try again
    </button>
  </div>
);
