/*
 * A tiny error boundary for the optional parts of a wait scene (the 3D
 * layers). If a lazy chunk fails to load or a layer throws while rendering,
 * it draws nothing and tells the scene, which carries on with its flat SVG.
 */
import { Component, type ReactNode } from 'react';

/** Renders nothing and tells the parent when its children fail (e.g. a chunk will not load). */
export class Fallback extends Component<{ onError: () => void; children: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
