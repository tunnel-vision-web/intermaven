import React from 'react';
import AuthFormContent from './AuthFormContent';

function AuthPage() {
  return (
    <div className="auth-page" data-testid="auth-page">
      <div className="auth-bg"></div>
      <div className="auth-container">
        <AuthFormContent />
      </div>
    </div>
  );
}

export default AuthPage;
