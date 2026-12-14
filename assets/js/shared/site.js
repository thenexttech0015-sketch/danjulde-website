document.querySelectorAll('.year, #year').forEach((element) => {
  element.textContent = new Date().getFullYear();
});

document.addEventListener('DOMContentLoaded', async () => {
  const supabaseUrl = 'https://iorezlnnzfppdjbissgz.supabase.co';
  const supabaseKey = 'sb_publishable_n-WoYEuUgBMbI20o2m_8QQ_WeCNGErs';
  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/site_settings?select=setting_key,setting_value`, {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}`, Accept: 'application/json' }
    });
    if (!response.ok) throw new Error(`Could not load site settings (${response.status}).`);
    const settings = Object.fromEntries(
      (await response.json()).map(({ setting_key, setting_value }) => [setting_key, setting_value])
    );
    document.querySelectorAll('[data-site-setting]').forEach((element) => {
      const value = settings[element.dataset.siteSetting];
      if (value) element.textContent = value;
    });
    if (settings.contact_phone) {
      document.querySelectorAll('a[href^="tel:"]').forEach((anchor) => {
        anchor.href = `tel:${settings.contact_phone.replace(/[^\d+]/g, '')}`;
      });
    }
    if (settings.whatsapp_number) {
      document.querySelectorAll('a[href*="wa.me/"]').forEach((anchor) => {
        const url = new URL(anchor.href);
        anchor.href = `https://wa.me/${settings.whatsapp_number.replace(/\D/g, '')}${url.search}`;
      });
    }
    if (settings.company_name) {
      document.querySelectorAll('.brand-logo').forEach((logo) => {
        logo.alt = `${settings.company_name} logo`;
      });
    }
  } catch (error) {
    console.error('Unable to apply public site settings:', error);
  }
});
