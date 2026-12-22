import React, { useRef, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { apiRequest, state, updateState } from '../../state.js';
import { CITIES, getProfileFieldError, isProfileFormValid } from './profileValidation.js';

export function CustomerProfileView() {
  const { appState, showModal } = useApp();
  const profile = appState.customerProfile || {};

  const [name, setName] = useState(profile.name || appState.user?.name || '');
  const [phone, setPhone] = useState(profile.phone_number || '');
  const [address, setAddress] = useState(profile.address || '');
  const [city, setCity] = useState(profile.city || '');
  const [errors, setErrors] = useState({});
  const [avatarSrc, setAvatarSrc] = useState('');
  const fileInputRef = useRef(null);

  const email = profile.email || appState.user?.username || '';
  const userInitial = (name || email || 'U')[0].toUpperCase();
  const formValid = isProfileFormValid({ name, phone, address, city });

  const validateField = (fieldName, value) => {
    const err = getProfileFieldError(fieldName, value);
    setErrors((prev) => ({ ...prev, [fieldName]: err }));
    return !err;
  };

  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showModal({ title: 'Invalid File', message: 'Please select an image file.', type: 'error' });
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => setAvatarSrc(ev.target.result);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const ok =
      validateField('name', name) &
      validateField('phone_number', phone) &
      validateField('address', address) &
      validateField('city', city);
    if (!ok) return;

    const payload = { name, email, phone_number: phone, address, city };
    try {
      if (!state.user?.customer_id) {
        throw new Error('Customer ID not found in session. Please log in again.');
      }
      await apiRequest(`/v1/customers/${state.user.customer_id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });

      const updatedUser = payload.name ? { ...state.user, name: payload.name } : state.user;
      updateState({
        customerProfile: { ...state.customerProfile, ...payload },
        user: updatedUser,
      });

      showModal({
        title: 'Profile Updated',
        message: 'Your profile changes have been saved successfully.',
        type: 'success',
      });
    } catch (err) {
      showModal({
        title: 'Update Failed',
        message: 'Failed to save changes: ' + err.message,
        type: 'error',
      });
    }
  };

  return (
    <div className="profile-page-wrapper">
      <div className="profile-card max-sm:!rounded-[var(--radius-lg)] max-sm:!px-5 max-sm:!py-7">
        <div className="profile-card-header">
          <h3 className="profile-card-title">My Profile</h3>
          <p className="profile-card-subtitle">Manage your personal information, delivery city, and shipping address</p>
        </div>

        <div className="profile-avatar-section">
          <div className="profile-avatar-ring" onClick={() => fileInputRef.current?.click()} title="Click to upload photo">
            {!avatarSrc ? (
              <div className="profile-avatar-inner">{userInitial}</div>
            ) : (
              <img
                src={avatarSrc}
                alt="Profile Photo"
                style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
              />
            )}
            <div className="profile-avatar-overlay">
              <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleAvatarUpload}
          />
          <div className="profile-avatar-name">{name || 'Your Name'}</div>
          <div className="profile-avatar-role">
            <span className="profile-role-badge">
              <span className="profile-role-dot" />
              Customer
            </span>
          </div>
          <button type="button" className="profile-upload-btn" onClick={() => fileInputRef.current?.click()}>
            <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            Upload Photo
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="profile-form">
          <div className="profile-fields">
            <label className="field profile-field">
              <span className="profile-field-label">Full Name</span>
              <input
                name="name"
                type="text"
                value={name}
                placeholder="Enter your full name"
                onChange={(e) => {
                  setName(e.target.value);
                  validateField('name', e.target.value);
                }}
                required
                className="profile-input"
                style={errors.name ? { borderColor: '#ef4444' } : undefined}
              />
              {errors.name && <span className="profile-error-msg">{errors.name}</span>}
            </label>

            <label className="field profile-field">
              <span className="profile-field-label">Email Address</span>
              <input name="email" type="email" value={email} readOnly className="profile-input profile-input-readonly" />
              <span className="profile-field-hint">Email cannot be changed</span>
            </label>

            <label className="field profile-field">
              <span className="profile-field-label">Phone Number</span>
              <input
                name="phone_number"
                type="text"
                value={phone}
                placeholder="10-digit phone number"
                onChange={(e) => {
                  setPhone(e.target.value);
                  validateField('phone_number', e.target.value);
                }}
                required
                className="profile-input"
                style={errors.phone_number ? { borderColor: '#ef4444' } : undefined}
              />
              {errors.phone_number && <span className="profile-error-msg">{errors.phone_number}</span>}
            </label>

            <label className="field profile-field">
              <span className="profile-field-label">City / Delivery Region</span>
              <select
                name="city"
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  validateField('city', e.target.value);
                }}
                required
                className="profile-input"
                style={{ background: 'transparent', ...(errors.city ? { borderColor: '#ef4444' } : {}) }}
              >
                <option value="" disabled>
                  Select your city...
                </option>
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              {errors.city && <span className="profile-error-msg">{errors.city}</span>}
              <span className="profile-field-hint">Used to prioritize stock from your nearest warehouse hub</span>
            </label>

            <label className="field profile-field">
              <span className="profile-field-label">Shipping Address</span>
              <input
                name="address"
                type="text"
                value={address}
                placeholder="Enter your delivery address"
                onChange={(e) => {
                  setAddress(e.target.value);
                  validateField('address', e.target.value);
                }}
                required
                className="profile-input"
                style={errors.address ? { borderColor: '#ef4444' } : undefined}
              />
              {errors.address && <span className="profile-error-msg">{errors.address}</span>}
            </label>
          </div>

          <button
            type="submit"
            id="save-profile-btn"
            className="primary-button profile-save-btn"
            disabled={!formValid}
            style={{ opacity: formValid ? 1 : 0.5, cursor: formValid ? 'pointer' : 'not-allowed' }}
          >
            Save Changes
          </button>
        </form>
      </div>
    </div>
  );
}
