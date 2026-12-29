// Valide req.body avec un schéma zod et remplace req.body par la version nettoyée.
function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = {};
      for (const issue of result.error.issues) {
        details[issue.path.join('.') || 'body'] = issue.message;
      }
      return res.status(400).json({ error: 'Données invalides', details });
    }
    req.body = result.data;
    next();
  };
}

module.exports = { validate };
