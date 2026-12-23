import { expect, test } from 'claude-code/testing'
import { excerpt, scrub } from './lib/scrub'

test('sk- key is replaced', () => {
  expect(scrub('use sk-FAKEFAKEFAKEFAKE1234 now')).toBe('use [secret] now')
})
test('ghp_ token is replaced', () => {
  expect(scrub('x ghp_FAKEFAKEFAKEFAKEFAKE1234 y')).toBe('x [secret] y')
})
test('AWS key id is replaced', () => {
  expect(scrub('id AKIAFAKEFAKEFAKE1234 ok')).toBe('id [secret] ok')
})
test('JWT is replaced', () => {
  expect(scrub('t eyJfake.eyJfake.fakesig end')).toBe('t [secret] end')
})
test('key=value keeps key name and separator, case-insensitive', () => {
  expect(scrub('password: hunter2')).toBe('password: [secret]')
  expect(scrub('API_KEY=abc123')).toBe('API_KEY=[secret]')
  expect(scrub('Token = zzz')).toBe('Token = [secret]')
})
test('email is replaced', () => {
  expect(scrub('mail a.b@example.com please')).toBe('mail [email] please')
})
test('long unbroken string loses its value', () => {
  const out = scrub('X-Test-Login-Key: abcdef0123456789abcdef0123456789abcdef01')
  expect(out.includes('abcdef0123456789')).toBe(false)
})
test('normal sentence is unchanged', () => {
  expect(scrub('please fix the login button')).toBe('please fix the login button')
})
test('excerpt cuts long text to max with ellipsis', () => {
  const r = excerpt('hello '.repeat(100))
  expect(Array.from(r).length).toBe(160)
  expect(r.endsWith('…')).toBe(true)
})
test('excerpt collapses whitespace and keeps short text', () => {
  expect(excerpt('a\n\n  b\tc')).toBe('a b c')
})
test('text exactly at max has no ellipsis', () => {
  const s = 'ab '.repeat(53) + 'a'
  expect(excerpt(s)).toBe(s)
})
test('excerpt never splits surrogate pairs', () => {
  const r = excerpt('😀'.repeat(200), 10)
  expect(Array.from(r).length).toBe(10)
  expect(r).toBe('😀'.repeat(9) + '…')
})
test('excerpt handles Hindi by code points', () => {
  const r = excerpt('इस बटन को ठीक करो '.repeat(30), 20)
  expect(Array.from(r).length).toBe(20)
  expect(r.endsWith('…')).toBe(true)
})
test('excerpt scrubs secrets', () => {
  expect(excerpt('my password=abc')).toBe('my password=[secret]')
})

test('quoted JSON keys and values are scrubbed', () => {
  expect(scrub('{"password": "hunter2"}')).toBe('{"password": "[secret]"}')
  expect(scrub('"apiKey":"abc"')).toBe('"apiKey":"[secret]"')
  expect(scrub('"token": "xyz"')).toBe('"token": "[secret]"')
})
test('quoted value with spaces is replaced whole', () => {
  const out = scrub('password="my long phrase" next')
  expect(out).toBe('password="[secret]" next')
})
test('Bearer token is replaced', () => {
  expect(scrub('Authorization: Bearer abc.def')).toBe('Authorization: Bearer [secret]')
  expect(scrub('bearer abc123xyz')).toBe('bearer [secret]')
})
test('sk- inside a word is not a secret', () => {
  expect(scrub('risk-assessment-framework-doc')).toBe('risk-assessment-framework-doc')
})
test('40-char header value fully replaced', () => {
  expect(scrub('X-Test-Login-Key: abcdef0123456789abcdef0123456789abcdef01')).toBe('X-Test-Login-Key: [secret]')
})

test('prefixed key names are scrubbed', () => {
  for (const k of ['access_token', 'auth_token', 'client_secret', 'GITHUB_TOKEN', 'OPENAI_API_KEY', 'userPassword']) {
    expect(scrub(`${k}=x`)).toBe(`${k}=[secret]`)
  }
})
test('my_token_count = 5 is unchanged', () => {
  expect(scrub('my_token_count = 5')).toBe('my_token_count = 5')
})
test('bearer in prose is unchanged', () => {
  expect(scrub('the bearer of good news')).toBe('the bearer of good news')
})

test('more secret key names keep the key and lose the value', () => {
  expect(scrub('SECRET_KEY=django-insecure-abc123')).toBe('SECRET_KEY=[secret]')
  expect(scrub('password_hash=pbkdf2$abc')).toBe('password_hash=[secret]')
  expect(scrub('token_value: abc123')).toBe('token_value: [secret]')
  expect(scrub('pwd=hunter2')).toBe('pwd=[secret]')
  expect(scrub('DB_PASS=hunter2')).toBe('DB_PASS=[secret]')
  expect(scrub('auth: hunter2')).toBe('auth: [secret]')
})
test('a --password flag loses its value', () => {
  expect(scrub('mysql --password hunter2 -u root')).toBe('mysql --password [secret] -u root')
  expect(scrub('cli --db-password=hunter2')).toBe('cli --db-password=[secret]')
})
test('an unclosed quote takes the rest of the line', () => {
  expect(scrub('password="my long phrase\nnext line')).toBe('password="[secret]\nnext line')
  expect(scrub("token: 'abc def")).toBe("token: '[secret]")
})
test('Google and Stripe keys are replaced', () => {
  expect(scrub('key AIzaFAKEFAKEFAKEFAKEFAKEFAKEFAKEFAKE123 ok')).toBe('key [secret] ok')
  expect(scrub('use sk_live_FAKEFAKEFAKEFAKE12 now')).toBe('use [secret] now')
  expect(scrub('use rk_test_FAKEFAKEFAKEFAKE12 now')).toBe('use [secret] now')
})
test('count-like key names are not secrets', () => {
  for (const k of ['token_count', 'max_token_len', 'password_length', 'token_limit', 'auth_max', 'secret_size', 'pass_min']) {
    expect(scrub(`${k} = 5`)).toBe(`${k} = 5`)
  }
  expect(scrub('--token-limit 5')).toBe('--token-limit 5')
})
test('prose with key words is unchanged', () => {
  expect(scrub('pass the test')).toBe('pass the test')
  expect(scrub('authentication works')).toBe('authentication works')
  expect(scrub('the token is wrong and the password too')).toBe('the token is wrong and the password too')
})
