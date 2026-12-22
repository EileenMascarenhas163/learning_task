export const CITIES = ['Mumbai', 'Delhi', 'Bangalore', 'Chennai', 'Kolkata'];

export function getProfileFieldError(name, value) {
  const val = String(value || '').trim();
  if (name === 'name') {
    if (val.length < 2) return 'Name must be at least 2 characters.';
  } else if (name === 'phone_number' || name === 'phone') {
    if (!/^\d{10}$/.test(val)) return 'Phone number must be exactly 10 digits.';
  } else if (name === 'address') {
    if (val.length < 5) return 'Address must be at least 5 characters.';
  } else if (name === 'city') {
    if (!val) return 'Please select a city.';
  }
  return '';
}

export function isProfileFormValid({ name, phone, address, city }) {
  return (
    !getProfileFieldError('name', name) &&
    !getProfileFieldError('phone_number', phone) &&
    !getProfileFieldError('address', address) &&
    !getProfileFieldError('city', city)
  );
}
