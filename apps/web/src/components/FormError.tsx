import { ApiError } from "../api/client";

export function FormError({ error }: { error: unknown }) {
  if (!error) {
    return null;
  }

  const message =
    error instanceof Error ? error.message : "Something went wrong";
  const details = error instanceof ApiError ? error.details : undefined;

  return (
    <div className="form-error" role="alert">
      <p>{message}</p>
      {details && (
        <ul>
          {Object.entries(details).flatMap(([field, messages]) =>
            messages.map((detail) => (
              <li key={`${field}-${detail}`}>
                <strong>{field}:</strong> {detail}
              </li>
            )),
          )}
        </ul>
      )}
    </div>
  );
}
