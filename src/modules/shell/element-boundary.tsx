"use client"

import { Component, ReactNode } from "react"

/**
 * Shell drawing (jyt#3033): one broken shell element must not take the page down.
 * Whatever an element throws while drawing, the rest of the page still shows.
 */
export default class ElementBoundary extends Component<
  { children: ReactNode; elementId: string },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    // eslint-disable-next-line no-console
    console.error(`[shell] element "${this.props.elementId}" failed to draw`, error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}
