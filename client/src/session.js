import { reactive } from 'vue';

const session = reactive({ user: null, checked: false });

session.load = async () => {
  try {
    const response = await fetch('/api/auth/me');
    const data = await response.json();
    session.user = response.ok ? data.user : null;
  } catch {
    session.user = null;
  } finally {
    session.checked = true;
  }
};

export default session;
