<!-- The dot beside "in progress". Only its opacity moves: a moving shadow repaints on the main thread for as long as the screen is open. -->
<span class="live-dot" aria-hidden="true"></span>

<style>
  .live-dot {
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--accent);
  }
  @media (prefers-reduced-motion: no-preference) {
    .live-dot {
      animation: live 1.6s ease-in-out infinite;
    }
  }
  @keyframes live {
    50% {
      opacity: 0.35;
    }
  }
</style>
