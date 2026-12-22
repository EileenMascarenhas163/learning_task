import React, { useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { handleLogin, handleSignup } from '../auth.js';

export function LoginScreen({ portal = 'customer' }) {
  const { authMode, toggleAuth } = useApp();
  const [showPassword, setShowPassword] = useState(false);
  const isStaffPortal = portal === 'admin' || portal === 'support';
  const isLogin = isStaffPortal ? true : authMode !== 'signup';

  return (
    <>
      <style>{`
        .auth-wrapper {
          min-height: 100vh;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 32px 16px;
          background-color: var(--bg-main, #F5F6F8);
          background-image:
            radial-gradient(circle at 10% 20%, rgba(45, 91, 227, 0.05) 0%, transparent 40%),
            radial-gradient(circle at 90% 80%, rgba(12, 127, 166, 0.06) 0%, transparent 45%);
        }
        .auth-card {
          width: 100%;
          max-width: 440px;
          background: #FFFFFF;
          border: 1px solid var(--border, #E3E6EC);
          border-radius: var(--radius-xl, 14px);
          box-shadow: 0 10px 30px -5px rgba(26, 31, 46, 0.08), 0 4px 12px -2px rgba(26, 31, 46, 0.04);
          padding: 40px 36px;
          animation: authCardFadeIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes authCardFadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .auth-brand { display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 24px; }
        .auth-brand-badge {
          width: 36px; height: 36px; background: var(--primary, #2D5BE3); color: #FFFFFF;
          border-radius: var(--radius-md, 8px); display: flex; align-items: center; justify-content: center;
          font-weight: 800; font-size: 19px; box-shadow: 0 2px 6px rgba(45, 91, 227, 0.28);
        }
        .auth-brand-name { font-size: 21px; font-weight: 800; letter-spacing: -0.03em; color: var(--text-main, #1A1F2E); }
        .auth-header { text-align: center; margin-bottom: 28px; }
        .auth-title { font-size: 22px; font-weight: 800; color: var(--text-main, #1A1F2E); letter-spacing: -0.02em; margin: 0 0 6px 0; }
        .auth-subtitle { font-size: 13.5px; color: var(--text-muted, #5B6472); line-height: 1.5; margin: 0; }
        .auth-form { display: flex; flex-direction: column; gap: 16px; }
        .auth-field { display: flex; flex-direction: column; gap: 6px; text-align: left; }
        .auth-label { font-size: 12.5px; font-weight: 700; color: var(--text-main, #1A1F2E); }
        .auth-input-wrapper { position: relative; display: flex; align-items: center; }
        .auth-input {
          width: 100%; height: 42px; padding: 0 14px; font-size: 14px; font-family: inherit;
          border: 1px solid var(--border, #E3E6EC); border-radius: var(--radius-sm, 6px);
          background: #FFFFFF; color: var(--text-main, #1A1F2E); outline: none;
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
        }
        .auth-input:focus { border-color: var(--primary, #2D5BE3); box-shadow: 0 0 0 3px rgba(45, 91, 227, 0.15); }
        .auth-input::placeholder { color: var(--text-subtle, #8991A0); }
        .auth-toggle-pwd {
          position: absolute; right: 10px; background: transparent; border: none;
          color: var(--text-muted, #5B6472); cursor: pointer; padding: 4px;
          display: flex; align-items: center; justify-content: center; border-radius: var(--radius-xs, 4px);
        }
        .auth-toggle-pwd:hover { color: var(--text-main, #1A1F2E); }
        .auth-submit-btn {
          width: 100%; height: 44px; background: var(--primary, #2D5BE3); color: #FFFFFF;
          font-size: 14.5px; font-weight: 700; border: none; border-radius: var(--radius-sm, 6px);
          margin-top: 8px; cursor: pointer; transition: background-color 0.15s ease, transform 0.15s ease;
        }
        .auth-submit-btn:hover { background: var(--primary-hover, #2447BD); transform: translateY(-1px); }
        .auth-submit-btn:active { transform: translateY(0); }
        .auth-footer {
          margin-top: 24px; padding-top: 20px; border-top: 1px solid var(--border-subtle, #EEF0F4);
          text-align: center; font-size: 13.5px; color: var(--text-muted, #5B6472);
        }
        .auth-switch-link { font-weight: 700; color: var(--primary, #2D5BE3); text-decoration: none; margin-left: 4px; cursor: pointer; }
        .auth-switch-link:hover { text-decoration: underline; }
      `}</style>

      <div className="auth-wrapper">
        <div className="auth-card">
          <div className="auth-brand">
            <div className="auth-brand-badge">R</div>
            <span className="auth-brand-name">RetailCo</span>
          </div>

          <div className="auth-header">
            <h1 className="auth-title">
              {portal === 'admin'
                ? 'Admin Portal'
                : portal === 'support'
                ? 'Support Portal'
                : isLogin
                ? 'Welcome Back'
                : 'Create an Account'}
            </h1>
            <p className="auth-subtitle">
              {portal === 'admin'
                ? 'Sign in with your operations admin credentials.'
                : portal === 'support'
                ? 'Sign in with your support team credentials.'
                : isLogin
                ? 'Sign in to access your dashboard and manage orders.'
                : 'Sign up to shop our verified catalog and track deliveries.'}
            </p>
          </div>

          <form className="auth-form" onSubmit={isLogin ? (e) => handleLogin(e, portal) : handleSignup}>
            {!isLogin && (
              <>
                <div className="auth-field">
                  <label className="auth-label" htmlFor="reg-name">Full Name</label>
                  <div className="auth-input-wrapper">
                    <input id="reg-name" name="name" type="text" placeholder="John Doe" minLength={2} maxLength={255} required className="auth-input" />
                  </div>
                </div>

                <div className="auth-field">
                  <label className="auth-label" htmlFor="reg-phone">Phone Number</label>
                  <div className="auth-input-wrapper">
                    <input id="reg-phone" name="phone_number" type="tel" placeholder="10-digit mobile number" pattern="[0-9]{10}" maxLength={10} required className="auth-input" />
                  </div>
                </div>

                <div className="auth-field">
                  <label className="auth-label" htmlFor="reg-address">Shipping Address</label>
                  <div className="auth-input-wrapper">
                    <input id="reg-address" name="address" type="text" placeholder="123 Main Street, Suite 100" minLength={5} maxLength={500} required className="auth-input" />
                  </div>
                </div>

                <div className="auth-field">
                  <label className="auth-label" htmlFor="reg-city">City / Region</label>
                  <div className="auth-input-wrapper">
                    <select id="reg-city" name="city" required defaultValue="" className="auth-input" style={{ background: 'transparent' }}>
                      <option value="" disabled>Select your city...</option>
                      <option value="Mumbai">Mumbai</option>
                      <option value="Delhi">Delhi</option>
                      <option value="Bangalore">Bangalore</option>
                      <option value="Chennai">Chennai</option>
                      <option value="Kolkata">Kolkata</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-email">Email Address</label>
              <div className="auth-input-wrapper">
                <input
                  id="auth-email"
                  name={isLogin ? 'username' : 'email'}
                  type="email"
                  placeholder="name@company.com"
                  autoComplete="email"
                  required
                  className="auth-input"
                />
              </div>
            </div>

            <div className="auth-field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="auth-label" htmlFor="auth-password">Password</label>
              </div>
              <div className="auth-input-wrapper">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Minimum 8 characters"
                  minLength={8}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  required
                  className="auth-input"
                  style={{ paddingRight: '38px' }}
                />
                <button
                  type="button"
                  className="auth-toggle-pwd"
                  onClick={() => setShowPassword((prev) => !prev)}
                  title="Toggle password visibility"
                  aria-label="Toggle password visibility"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </button>
              </div>
            </div>

            <button className="auth-submit-btn" type="submit">
              {isLogin ? 'Sign In to Account' : 'Create Customer Account'}
            </button>
          </form>

          {!isStaffPortal && (
            <div className="auth-footer">
              {isLogin ? "Don't have an account?" : 'Already have an account?'}
              <a href="#" onClick={toggleAuth} className="auth-switch-link">
                {isLogin ? 'Sign Up' : 'Sign In'}
              </a>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
