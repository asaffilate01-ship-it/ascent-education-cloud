// Opt in explicitly. Never substitute a provider for an incomplete custom host.
export function resolveMailProvider(config) {
  if (!config || config.provider === undefined) return config;
  if (config.provider !== 'fasthosts') throw Error('unknown_mail_provider');
  const fixed = {
    imapHost: 'mail.livemail.co.uk',
    smtpHost: 'smtp.livemail.co.uk',
    smtpPort: 465,
    user: config.address,
    smtpUser: config.address,
  };
  for (const [key, value] of Object.entries(fixed)) {
    if (config[key] !== undefined && config[key] !== value)
      throw Error('conflicting_fasthosts_setting');
  }
  return { ...config, ...fixed };
}
