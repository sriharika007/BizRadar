"""Accounts, sessions and saved spots."""
import hashlib, hmac, ipaddress, json, re, secrets, time
from collections import defaultdict, deque
from threading import Lock

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field

try:
    from . import config, store
    from .store import database
except ImportError:
    import config, store
    from store import database

COOKIE = "bizradar_session"
DAY = 86_400
STAY = 30 * DAY
GUEST_STAY = 3 * DAY
MOST_SPOTS = 50
LARGEST = 8_000


# Passwords are stored as scrypt hashes, each with its own salt.
def _scrypt(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)


def lock_up(password):
    salt = secrets.token_bytes(16)
    return f"{salt.hex()}${_scrypt(password, salt).hex()}"


def opens(password, stored):
    salt, _, key = stored.partition("$")
    return hmac.compare_digest(_scrypt(password, bytes.fromhex(salt)).hex(), key)


# Checked when an email is unknown, so that the answer takes as long as for a known one.
NOBODY = lock_up(secrets.token_hex(8))


class Limit:
    """At most `most` tries in `seconds` for each key. Kept in memory: a restart forgets it."""

    def __init__(self, most, seconds):
        self.most, self.seconds, self.tries, self.lock = most, seconds, defaultdict(deque), Lock()

    def check(self, key):
        now = time.monotonic()
        with self.lock:
            if len(self.tries) > 10_000:
                self.tries.clear()
            tries = self.tries[key]
            while tries and tries[0] < now - self.seconds:
                tries.popleft()
            if len(tries) >= self.most:
                raise HTTPException(429, f"Too many tries. Wait {max(1, round((tries[0] + self.seconds - now) / 60))} min, then try again.")
            tries.append(now)

    def forget(self, key):
        with self.lock:
            self.tries.pop(key, None)


# On a host, visitors come through the site's own server and can share one address, so an address may try more there.
SHARED = 10 if config.HOSTED else 1
per_person = Limit(8, 600)
per_address = Limit(40 * SHARED, 600)
new_accounts = Limit(30 * SHARED, 3600)


def address(request):
    """Who is asking. The host, or the tunnel on this computer, names the real visitor in a header."""
    if config.HOSTED:
        return request.headers.get("x-real-ip") or "unknown"
    host = request.client.host if request.client else ""
    try:
        if ipaddress.ip_address(host).is_loopback:
            return request.headers.get("cf-connecting-ip", host)
    except ValueError:
        pass
    return host


def own_page(request: Request):
    # Another website can make a browser send a form here, but not with a header of our own.
    if request.headers.get("x-bizradar") != "1":
        raise HTTPException(403, "This request did not come from BizRadar.")


def private(response: Response):
    response.headers["Cache-Control"] = "no-store"


router = APIRouter(prefix="/api", dependencies=[Depends(private)])
ours = [Depends(own_page)]


def key_of(token):
    return hashlib.sha256(token.encode()).hexdigest()


def visitor(request: Request):
    """The person behind the request, or None."""
    token = request.cookies.get(COOKIE)
    if not token:
        return None
    with database() as db:
        row = db.execute('SELECT users.* FROM sessions JOIN users ON users.id = sessions."user" WHERE token = ? AND ends > ?', (key_of(token), time.time())).fetchone()
    return dict(row) if row else None


def person(user=Depends(visitor)):
    if not user:
        raise HTTPException(401, "Log in first.")
    return user


def secure(request):
    """Whether the visitor came over https. A host ends https before our server and says so in a header."""
    return "https" in (request.url.scheme, request.headers.get("x-forwarded-proto"))


def start_session(db, request, response, user, stay=STAY):
    old = request.cookies.get(COOKIE)
    if old:
        db.execute("DELETE FROM sessions WHERE token = ?", (key_of(old),))
    db.execute("DELETE FROM sessions WHERE ends < ?", (time.time(),))
    token = secrets.token_urlsafe(32)
    db.execute("INSERT INTO sessions VALUES (?, ?, ?)", (key_of(token), user, time.time() + stay))
    response.set_cookie(COOKIE, token, max_age=stay, httponly=True, samesite="lax", secure=secure(request), path="/")


def about(user):
    return {"name": user["name"], "email": user["email"], "guest": bool(user["guest"])}


class Login(BaseModel):
    email: str = Field(max_length=200)
    password: str = Field(max_length=200)


class Signup(Login):
    name: str = Field(max_length=80)


def clean_email(email):
    email = email.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s.]{2,}", email):
        raise HTTPException(422, "Enter an email address like name@example.com.")
    return email


@router.get("/me")
def me(user=Depends(visitor)):
    return {"user": about(user) if user else None}


@router.post("/signup", dependencies=ours)
def signup(form: Signup, request: Request, response: Response, user=Depends(visitor)):
    name, email = " ".join(form.name.split()), clean_email(form.email)
    if not name:
        raise HTTPException(422, "Enter your name.")
    if len(form.password) < 8:
        raise HTTPException(422, "Use at least 8 characters for the password.")
    new_accounts.check(address(request))
    password = lock_up(form.password)
    try:
        with database() as db:
            if user and user["guest"]:
                # Whoever looked around as a guest keeps the spots they saved.
                db.execute("UPDATE users SET name = ?, email = ?, password = ?, guest = 0 WHERE id = ?", (name, email, password, user["id"]))
                number = user["id"]
            else:
                number = db.execute("INSERT INTO users (name, email, password, guest, created) VALUES (?, ?, ?, 0, ?) RETURNING id", (name, email, password, time.time())).fetchall()[0]["id"]
            start_session(db, request, response, number)
    except store.Taken:
        raise HTTPException(409, "There is already an account with this email. Log in instead.")
    return {"user": {"name": name, "email": email, "guest": False}}


@router.post("/login", dependencies=ours)
def login(form: Login, request: Request, response: Response):
    email, who = clean_email(form.email), address(request)
    per_address.check(who)
    per_person.check((who, email))
    with database() as db:
        user = db.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        if not opens(form.password, user["password"] if user else NOBODY) or not user:
            raise HTTPException(401, "The email or the password is not right.")
        start_session(db, request, response, user["id"])
    per_person.forget((who, email))
    return {"user": about(user)}


@router.post("/guest", dependencies=ours)
def guest(request: Request, response: Response):
    """A throwaway account, for looking around before signing up."""
    new_accounts.check(address(request))
    now = time.time()
    with database() as db:
        db.execute("DELETE FROM users WHERE guest = 1 AND created < ?", (now - GUEST_STAY,))
        number = db.execute("INSERT INTO users (name, guest, created) VALUES ('Guest', 1, ?) RETURNING id", (now,)).fetchall()[0]["id"]
        start_session(db, request, response, number, GUEST_STAY)
    return {"user": {"name": "Guest", "email": None, "guest": True}}


@router.post("/logout", dependencies=ours)
def logout(request: Request, response: Response):
    token = request.cookies.get(COOKIE)
    if token:
        with database() as db:
            db.execute("DELETE FROM sessions WHERE token = ?", (key_of(token),))
    response.delete_cookie(COOKIE, path="/")
    return {"user": None}


@router.delete("/me", dependencies=ours)
def leave(response: Response, user=Depends(person)):
    """Deletes the account with everything in it."""
    with database() as db:
        db.execute("DELETE FROM users WHERE id = ?", (user["id"],))
    response.delete_cookie(COOKIE, path="/")
    return {"user": None}


class Spot(BaseModel):
    name: str = Field("", max_length=80)
    plan: dict
    # What the maps showed when it was last looked at, so a list of spots needs no new search.
    evidence: dict | None = None


def pack(value):
    text = json.dumps(value, separators=(",", ":"), allow_nan=False)
    if len(text) > LARGEST:
        raise HTTPException(413, "This spot holds too much to save.")
    return text


def unpack(row):
    return {"id": row["id"], "name": row["name"], "plan": json.loads(row["plan"]), "evidence": json.loads(row["evidence"]) if row["evidence"] else None,
            "created": row["created"], "changed": row["changed"]}


@router.get("/spots")
def spots(user=Depends(person)):
    with database() as db:
        rows = db.execute('SELECT * FROM spots WHERE "user" = ? ORDER BY created DESC', (user["id"],)).fetchall()
    return {"spots": [unpack(r) for r in rows]}


@router.post("/spots", dependencies=ours, status_code=201)
def add_spot(spot: Spot, user=Depends(person)):
    now, number = time.time(), secrets.token_urlsafe(9)
    plan, evidence = pack(spot.plan), pack(spot.evidence) if spot.evidence else None
    with database() as db:
        if db.execute('SELECT count(*) AS saved FROM spots WHERE "user" = ?', (user["id"],)).fetchone()["saved"] >= MOST_SPOTS:
            raise HTTPException(409, f"You have {MOST_SPOTS} spots, which is the most an account can hold. Delete one first.")
        db.execute("INSERT INTO spots VALUES (?, ?, ?, ?, ?, ?, ?)", (number, user["id"], spot.name.strip(), plan, evidence, now, now))
        row = db.execute("SELECT * FROM spots WHERE id = ?", (number,)).fetchone()
    return unpack(row)


@router.put("/spots/{number}", dependencies=ours)
def save_spot(number: str, spot: Spot, user=Depends(person)):
    plan, evidence = pack(spot.plan), pack(spot.evidence) if spot.evidence else None
    with database() as db:
        # Looking for the owner as well means nobody can reach the spots of someone else.
        done = db.execute('UPDATE spots SET name = ?, plan = ?, evidence = ?, changed = ? WHERE id = ? AND "user" = ?',
                          (spot.name.strip(), plan, evidence, time.time(), number, user["id"]))
        if not done.rowcount:
            raise HTTPException(404, "This spot was deleted.")
        row = db.execute("SELECT * FROM spots WHERE id = ?", (number,)).fetchone()
    return unpack(row)


@router.delete("/spots/{number}", dependencies=ours)
def drop_spot(number: str, user=Depends(person)):
    with database() as db:
        if not db.execute('DELETE FROM spots WHERE id = ? AND "user" = ?', (number, user["id"])).rowcount:
            raise HTTPException(404, "This spot was deleted already.")
    return {"deleted": number}
