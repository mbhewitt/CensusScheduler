"""Editable email text from the app (#795, Mew 2026-11-29): the published
op_content version of an email slug (body, plus "<slug>.subject"), filled the
way the app's fillTemplate() does. Returns None when nothing is published, so
the script keeps sending its built-in text.

    from app_copy import email_copy
    got = email_copy(cur, "email.welcome", {"link": URL}, {"shifts": (text, html)})
    if got: subject, text, html = got
"""
import html as _html
import re

_WRAP = ('<html><body style="font-family:Helvetica,Arial,sans-serif;color:#2f2f2f;'
         'line-height:1.5;max-width:600px;margin:0 auto;">{}</body></html>')


def html_to_text(h):
    """Same steps as client/src/utils/richText.ts htmlToText, with the blank
    line between paragraphs that emailTemplates.ts fillTemplate adds."""
    h = re.sub(r"</p>", "</p>\n", h, flags=re.I)
    h = re.sub(r"</p>\s*</li>", "</li>", h, flags=re.I)
    h = re.sub(r"<\s*br\s*/?>", "\n", h, flags=re.I)
    h = re.sub(r"<\s*li[^>]*>", "- ", h, flags=re.I)
    h = re.sub(r"</\s*(p|div|li|h[1-6]|ul|ol|tr)\s*>", "\n", h, flags=re.I)
    h = re.sub(r"<[^>]*>", "", h)
    for a, b in (("&nbsp;", " "), ("&lt;", "<"), ("&gt;", ">"), ("&quot;", '"'),
                 ("&#39;", "'"), ("&amp;", "&")):
        h = h.replace(a, b)
    return re.sub(r"\n{3,}", "\n\n", h).strip()


def _fill(s, vals):
    # an empty field takes its leading spaces with it, like the app
    return re.sub(r"([ \t]*)\{\{(\w+)\}\}", lambda m: m.group(1) + vals[m.group(2)]
                  if vals.get(m.group(2)) else "", s)


def email_copy(cur, slug, values, blocks=None):
    """values: {field: plain text}. blocks: {field: (text, html)} for
    pre-built parts like the shift list. → (subject|None, text, html) or None."""
    cur.execute("SELECT slug, html FROM op_content WHERE slug IN (%s, %s)"
                " AND valid_to IS NULL AND NOT is_draft", (slug, slug + ".subject"))
    rows = {r["slug"] if isinstance(r, dict) else r[0]: r["html"] if isinstance(r, dict) else r[1]
            for r in cur.fetchall()}
    if slug not in rows:
        return None
    return render(rows[slug], rows.get(slug + ".subject"), values, blocks)


def render(body, subject, values, blocks=None):
    blocks = blocks or {}
    # text: fill after converting, so values stay as typed
    text = _fill(html_to_text(body), {**values, **{k: t for k, (t, _) in blocks.items()}})
    # html: escaped values, pre-built html blocks as they are
    html = _fill(body, {**{k: _html.escape(v) for k, v in values.items()},
                        **{k: h for k, (_, h) in blocks.items()}})
    subj = re.sub(r"\s+", " ", _fill(html_to_text(subject), values)).strip() if subject else None
    return subj, text, _WRAP.format(html)


if __name__ == "__main__":  # selftest: python3 app_copy.py
    s, t, h = render("<p>Hi {{name}},</p><p>Shifts:</p><p>{{shifts}}</p><ul><li><p>a &amp; b</p></li></ul>",
                     "<p>Census: {{year}}  open</p>", {"name": "", "year": "2027"},
                     {"shifts": ("Fri 9:00", "<ul><li>Fri</li></ul>")})
    assert s == "Census: 2027 open", s
    assert t == "Hi,\n\nShifts:\n\nFri 9:00\n\n- a & b", repr(t)
    assert "<ul><li>Fri</li></ul>" in h and "Hi," in h, h
    assert _fill("x {{a}}", {"a": "<b>"}) == "x <b>"
    print("ok")
