export default function GameIcon({ id, className = "w-6 h-6" }) {
  switch (id) {
    case "bamboo":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          {/* Panda ears */}
          <circle cx="6.5" cy="6.5" r="2.2" fill="currentColor" stroke="none" />
          <circle cx="17.5" cy="6.5" r="2.2" fill="currentColor" stroke="none" />
          {/* Panda head */}
          <ellipse cx="12" cy="11.5" rx="6.8" ry="5.5" />
          {/* Eye patches */}
          <ellipse cx="9.2" cy="11" rx="1.6" ry="2" fill="currentColor" stroke="none" />
          <ellipse cx="14.8" cy="11" rx="1.6" ry="2" fill="currentColor" stroke="none" />
          {/* Eye glints */}
          <circle cx="9.5" cy="10.6" r="0.55" fill="#FFFFFF" stroke="none" />
          <circle cx="14.5" cy="10.6" r="0.55" fill="#FFFFFF" stroke="none" />
          {/* Nose */}
          <ellipse cx="12" cy="13.2" rx="1.1" ry="0.7" fill="currentColor" stroke="none" />
          {/* Horizontal bamboo stalk being munched */}
          <path d="M3 17.5h18" strokeWidth="2.4" />
          <path d="M7.5 16.3v2.4M16.5 16.3v2.4" />
        </svg>
      );

    case "poutine":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          {/* Bowl */}
          <path d="M4 13h16c0 4-3 6.5-8 6.5S4 17 4 13z" />
          {/* Fries sticking up */}
          <path d="M7.5 13l-1-6M10.5 13l.5-7.5M13.5 13l-.5-7M16.5 13l1-5.8" />
          {/* Cheese curds & gravy */}
          <ellipse cx="9" cy="10.5" rx="1.6" ry="1.1" fill="currentColor" stroke="none" />
          <ellipse cx="13" cy="9.5" rx="1.7" ry="1.1" fill="currentColor" stroke="none" />
          <ellipse cx="15.5" cy="11.2" rx="1.5" ry="1" fill="currentColor" stroke="none" />
          <path d="M6.5 13c1.8 1 3.6 1 5.5 0s3.7 1 5.5 0" />
        </svg>
      );

    case "cat":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          {/* Cat head with pointed ears */}
          <path d="M5 10V4.5l4 3h6l4-3V10c0 4.2-3.1 7.5-7 7.5S5 14.2 5 10z" />
          {/* Eyes */}
          <circle cx="9.2" cy="11.2" r="0.7" fill="currentColor" stroke="none" />
          <circle cx="14.8" cy="11.2" r="0.7" fill="currentColor" stroke="none" />
          {/* Nose & mouth */}
          <path d="M11.2 13.3h1.6l-.8 1-.8-1z" fill="currentColor" stroke="none" />
          {/* Whiskers */}
          <path d="M3 12.2l3.2.5M3 14.5l3.2-.3M21 12.2l-3.2.5M21 14.5l-3.2-.3" />
          {/* Playful tail */}
          <path d="M12 17.5c0 2.2 2.4 3 4.5 2.5 1.8-.4 3.2-1.8 3.5-3.5" />
        </svg>
      );

    case "duck":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          {/* Head */}
          <circle cx="14" cy="7.5" r="3.2" />
          {/* Eye */}
          <circle cx="15" cy="7" r="0.6" fill="currentColor" stroke="none" />
          {/* Beak */}
          <path d="M17.1 7.2l3.4.5-3.4 1.3" />
          {/* Body */}
          <path d="M11.4 9.5C9.2 9.8 6 10.6 4.8 13c-.8 1.6.1 3.5 2 3.8h8.7c2 0 3.5-1.5 3.5-3.4 0-1.6-1.1-2.8-2.6-3.2" />
          {/* Wing */}
          <path d="M9.5 13c1.5-.8 3.2-.5 4.2.5" />
          {/* Water ripple */}
          <path d="M3.5 19.5c2 .8 4-.8 6 0s4-.8 6 0 3.5-.6 5 0" />
        </svg>
      );

    case "frog":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          {/* Frog body */}
          <path d="M5.5 14.5c0-3.2 3.1-5.5 7-5.5 3.6 0 6.5 2 6.5 4.8 0 2.1-2.1 3.7-5 3.7H8.5c-1.8 0-3-1.2-3-3z" />
          {/* Eye bump */}
          <circle cx="14.8" cy="7.5" r="2.1" />
          <circle cx="15.2" cy="7.3" r="0.65" fill="currentColor" stroke="none" />
          {/* Belly curve */}
          <path d="M10.5 15.5c2 .5 4.2.2 5.6-.8" />
          {/* Back leg */}
          <path d="M8.5 14.2c-2.2.3-3.5 1.8-2.8 3.3.5 1 1.8 1.2 3.3 1" />
          {/* Front leg */}
          <path d="M14.5 15.5l1.2 3h1.5" />
        </svg>
      );

    case "mink":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          {/* Bushy tail */}
          <path d="M7.5 13.5c-2.5-.5-4.8.2-5 1.8-.2 1.4 1.8 2 4.5 1.2" />
          {/* Body & head */}
          <path d="M7.5 13.5c1.5-2.8 4.2-3 6.5-2 1.2-.8 2.4-2.2 3.8-2l3.2 1.3c.6.3.6 1-.1 1.3l-2.6.8c-1.2 1.2-2.4 2.2-4.3 2.2-2.2 0-4.2-.2-6.5.4" />
          {/* Ear */}
          <path d="M16.2 9.5a1.2 1.2 0 0 1 1.6-.9" />
          {/* Eye */}
          <circle cx="18.6" cy="10.7" r="0.5" fill="currentColor" stroke="none" />
          {/* Legs */}
          <path d="M9.5 15.3v2.7h1.6M15.2 14.9v3.1h1.5" />
        </svg>
      );

    case "penguin":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          {/* Head */}
          <circle cx="12.5" cy="6.5" r="3" />
          {/* Eye */}
          <circle cx="13.5" cy="6.2" r="0.55" fill="currentColor" stroke="none" />
          {/* Beak */}
          <path d="M15.4 6l3 1-3 1" />
          {/* Body */}
          <path d="M10.2 9.1C8.3 10.5 7.5 13 8.2 15.2c.6 1.8 2.2 2.8 4.3 2.8 2.4 0 4.2-1.5 4.5-3.8.2-1.8-.5-3.6-2-4.8" />
          {/* Belly curve */}
          <path d="M12.5 10.2c1.8.8 2.5 3 1.8 5.2" />
          {/* Wing */}
          <path d="M8.8 11.5l-2.8 2.2 2.2.8" />
          {/* Skate blade */}
          <path d="M10.5 18v2M14.5 18v2M7.5 20h10.5c.8 0 1.3-.5 1.3-1.1" />
        </svg>
      );

    case "pie":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          {/* Main pie (5 of 6 uniform 60-degree slices) */}
          <path d="M12 4.5A8.5 8.5 0 1 1 4.64 8.75L12 13V4.5z" />
          {/* Uniform 60-degree slice dividers */}
          <path d="M12 13l7.36-4.25M12 13l7.36 4.25M12 13v8.5M12 13l-7.36 4.25" />
          {/* Pulled-out 60-degree slice */}
          <path d="M10.2 10.9L2.84 6.65A8.5 8.5 0 0 1 10.2 2.4v8.5z" />
        </svg>
      );

    case "pizza":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          {/* Floating/tossed pizza */}
          <ellipse cx="12" cy="9" rx="9" ry="4.6" />
          <ellipse cx="12" cy="9" rx="6.8" ry="3.1" />
          {/* Slice lines across the pizza */}
          <path d="M5.2 9h13.6M12 5.9v6.2M7.3 6.8l9.4 4.4M16.7 6.8l-9.4 4.4" />
          {/* Pepperoni toppings */}
          <circle cx="9.6" cy="7.5" r="0.65" fill="currentColor" stroke="none" />
          <circle cx="14.4" cy="7.7" r="0.65" fill="currentColor" stroke="none" />
          <circle cx="9.8" cy="10.4" r="0.65" fill="currentColor" stroke="none" />
          <circle cx="14.2" cy="10.3" r="0.65" fill="currentColor" stroke="none" />
          {/* Toss motion arcs */}
          <path d="M7.5 16.6c2.8 1.3 6.2 1.3 9 0" />
          <path d="M9.5 19.8c1.6.7 3.4.7 5 0" />
        </svg>
      );

    default:
      return null;
  }
}
