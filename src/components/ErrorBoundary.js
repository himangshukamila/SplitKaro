import React from 'react';

import ErrorScreen from './ErrorScreen';

/**
 * Catches JS errors anywhere in the child component tree and renders the
 * ghost ErrorScreen instead of a white crash. Tapping "Home" resets the
 * boundary so the tree re-renders from scratch.
 */
class ErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.log('[ErrorBoundary] caught:', error, info?.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <ErrorScreen
          title="Boo! Something broke"
          subtitle="The app hit an unexpected error. Tap home to start fresh."
          onHomePress={this.handleReset}
        />
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
