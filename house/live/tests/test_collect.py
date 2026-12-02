"""Unit tests for the Example adapter (stdlib, no network). Run: python3 -m unittest -v tests/test_collect.py"""
import json, os, subprocess, sys, tempfile, threading, time, unittest, http.server
from datetime import datetime
from unittest import mock
from pathlib import Path
HERE = Path(__file__).resolve().parent
FEED_DIR = Path(os.environ.get("MESH_FEED_DIR", HERE.parent / "feed"))
sys.path.insert(0, str(FEED_DIR))
sys.dont_write_bytecode = True
import live_collect as uc  # noqa: E402


class Verdicts(unittest.TestCase):
    def m(self, body):
        x = uc.CRITIC_RE.match(body)
        return x.groups() if x else None

    def test_prefixes(self):
        self.assertEqual(self.m("**Reviewer: PASS: ready for lab test** @ af8c8d0"), ("PASS", None))
        self.assertEqual(self.m("**Reviewer: FAIL (P0/P1)** @ b599aab"), ("FAIL", None))
        self.assertEqual(self.m("**Reviewer: HOLD** @ 1234567"), ("HOLD", None))   # legacy, still read
        self.assertEqual(self.m("**Reviewer: FIX: two must-fix items, forge** @ 1234567"), ("FIX", None))
        self.assertEqual(self.m("**Reviewer re-check: FIX** @ d07d2c2"), (None, "FIX"))
        self.assertEqual(self.m("**Reviewer re-check: PASS, ready** @ d07d2c2"), (None, "PASS"))
        self.assertEqual(self.m("**Reviewer re-check:** pending @ abcdef1"), (None, None))

    def test_not_verdicts(self):
        for b in ("Reviewer: PASS", "**Reviewer: PASSED**", "Light PASS", "> **Reviewer: PASS**"):
            self.assertIsNone(self.m(b), b)

    def test_sha(self):
        self.assertEqual(uc.SHA_RE.search("**Reviewer: PASS** @ `af8c8d0`").group(1), "af8c8d0")


class Branding(unittest.TestCase):
    def test_relabel_keeps_repo_ids(self):
        self.assertEqual(uc.brand("Acme checkout fix in app"), "Example checkout fix in app")
        self.assertEqual(uc.brand("acmeco  docs\nline"), "Example docs line")
        self.assertEqual(uc.brand("mcp health"), "mcp health")
        self.assertEqual(uc.brand("chore: also ignore Acme_sdk.zip"), "chore: also ignore Example_sdk.zip")
        self.assertEqual(uc.brand("Fix DirectAcmeClient"), "Fix DirectExampleClient")
        self.assertEqual(uc.brand("acme-org/app#12"), "acme-org/app#12")
        at = "info" + chr(64) + "example.com"   # built from parts so the repo holds no address
        self.assertEqual(uc.brand(f"fix(support): wire {at} as SSOT"), "fix(support): wire [email] as SSOT")
        self.assertEqual(uc.brand("bump pkg@1.2.3 and @types/node"), "bump pkg@1.2.3 and @types/node")


class Credit(unittest.TestCase):
    def test_every_login_credits_a_seat_or_other(self):
        old = dict(uc.NODE_LC)
        try:
            uc.NODE_LC.update({"forge0x1[bot]": "forge", "critic0x[bot]": "critic", "htafolla": "Blaze"})
            self.assertEqual([uc.credit(x) for x in ("forge0x1[bot]", "Critic0x[bot]", "minime0x[bot]", "htafolla", "rando", None)],
                             ["forge", "critic", "github", "Blaze", "other", None])   # minime0x[bot] (workflow runs) is unmapped -> github
        finally:
            uc.NODE_LC.clear(); uc.NODE_LC.update(old)


class CreditNeverBlank(unittest.TestCase):
    def test_checks_workflows_deploys_commits_all_credited(self):
        from zoneinfo import ZoneInfo
        from unittest import mock
        ff = type("FF", (), {"CT": ZoneInfo("America/Chicago")})
        self.enterContext(mock.patch.object(uc, "SHOW_UNMAPPED", True))
        self.enterContext(mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge", "htafolla": "Blaze", "blaze0x1": "Blaze",
                                                      "critic0x[bot]": "critic", "github-actions[bot]": "CI"}))
        with tempfile.TemporaryDirectory() as d:
            col = uc.RepoCollector("acme/app", Path(d), ff, lambda *a: None)
            col.st["prs"]["7"] = {"author": "critic0x[bot]"}
            sha = "c" * 40
            col.commit_event(sha, "2026-10-13T15:00:00Z", "feat\n\nSeat: mill", "forge0x1[bot]", "main")
            col.commit_event("d" * 40, "2026-10-13T15:00:30Z", "chore", "htafolla", "main")
            T = "2026-10-13T15:01:00Z"
            col.put("chk", T, "GitHub", "GitHub", "check_run", "test ok", "u", None, sha=sha)          # commit author's trailer
            col.put("wf", T, "CI", "GitHub", "workflow_run", "ci", "u", 7, sha="e" * 40)             # PR author
            col.put("dep", T, "Railway", "GitHub", "deploy", "deploy ok", "u", None, sha="f" * 40)     # no seat -> github
            col.put("bot", T, "GitHub", "GitHub", "check_run", "x", "u", None, actor="some-app[bot]")  # unmapped bot -> github
            col.put("ci", T, "CI", "GitHub", "check_run", "x", "u", None, actor="github-actions[bot]")
            got = {k: e["credit"] for k, e in col.ev.items() if ":" not in k}
            self.assertEqual(got, {"chk": "mill", "wf": "critic", "dep": "github", "bot": "github", "ci": "github"})
            self.assertEqual(col.ev[f"acme/app:commit:{'d' * 40}"]["credit"], "Blaze")
            self.assertTrue(all(e.get("credit") for e in col.ev.values()))
            col.save()
            raw = json.loads(col.path.read_text())
            for e in raw["events"].values():
                e.pop("credit", None)                       # stored before credits existed
            col.path.write_text(json.dumps(raw))
            col2 = uc.RepoCollector("acme/app", Path(d), ff, lambda *a: None)
            self.assertTrue(all(e.get("credit") for e in col2.ev.values()))


class StoredCiUnmappedActor(unittest.TestCase):
    """A stored CI event whose actor is an unmapped bot must survive the next load and save."""

    def _ff(self):
        from zoneinfo import ZoneInfo
        return type("FF", (), {"CT": ZoneInfo("America/Chicago")})()

    def test_cursor_bot_ci_survives_load_and_save(self):
        self.enterContext(mock.patch.object(uc, "SHOW_UNMAPPED", False))
        removed = uc.NODE_LC.pop("cursor[bot]", None)
        self.addCleanup(lambda: removed is not None and uc.NODE_LC.__setitem__("cursor[bot]", removed))
        self.assertNotIn("cursor[bot]", uc.NODE_LC)
        self.assertEqual(uc.node("cursor[bot]"), "Others")
        eid = "acme/app:run:453"
        event = {
            "id": eid,
            "t_ct": "2026-10-20T08:00:00-05:00",
            "from": "CI",
            "to": "GitHub",
            "kind": "workflow_run",
            "direction": "internal",
            "label": "run ci · main · success",
            "source": "https://github.com/acme/app/actions/runs/453",
            "src_file": "github-api",
            "repo": "acme/app",
            "actor": "cursor[bot]",
            "status": "completed",
            "conclusion": "success",
        }
        with tempfile.TemporaryDirectory() as d:
            store = Path(d)
            path = store / "app.json"
            path.write_text(json.dumps({"events": {eid: dict(event)}, "state": {}}))
            logs = []
            col = uc.RepoCollector("acme/app", store, self._ff(), logs.append)
            self.assertIn(eid, col.ev)
            self.assertEqual(col.ev[eid]["from"], "CI")
            self.assertEqual(col.ev[eid]["actor"], "cursor[bot]")
            self.assertEqual(col.ev[eid]["kind"], "workflow_run")
            col.save()
            saved = json.loads(path.read_text())["events"][eid]
            self.assertEqual({k: saved[k] for k in event}, event)
            self.assertEqual(saved["from"], "CI")
            self.assertFalse(any("drop stored" in line and eid in line for line in logs))

    def test_ci_kind_is_not_relabeled(self):
        self.enterContext(mock.patch.object(uc, "SHOW_UNMAPPED", False))
        removed = uc.NODE_LC.pop("cursor[bot]", None)
        self.addCleanup(lambda: removed is not None and uc.NODE_LC.__setitem__("cursor[bot]", removed))
        eid = "acme/app:checkrun:9"
        event = {
            "id": eid, "t_ct": "2026-10-20T08:00:00-05:00", "from": "Runner", "to": "GitHub",
            "kind": "check_run", "label": "lint success", "source": "u", "src_file": "github-api",
            "repo": "acme/app", "actor": "cursor[bot]",
        }
        with tempfile.TemporaryDirectory() as d:
            store = Path(d)
            (store / "app.json").write_text(json.dumps({"events": {eid: event}, "state": {}}))
            col = uc.RepoCollector("acme/app", store, self._ff(), lambda *a: None)
            self.assertEqual(col.ev[eid]["from"], "Runner")
            col.save()
            saved = json.loads((store / "app.json").read_text())["events"][eid]
            self.assertEqual(saved["from"], "Runner")
            self.assertEqual(saved["actor"], "cursor[bot]")

    def test_load_logs_a_stored_event_it_drops(self):
        self.enterContext(mock.patch.object(uc, "SHOW_UNMAPPED", False))
        eid = "acme/app:commit:abc"
        event = {
            "id": eid, "t_ct": "2026-10-20T08:00:00-05:00", "from": "Others", "to": "GitHub",
            "kind": "commit", "label": "outside", "source": "u", "src_file": "github-api",
            "repo": "acme/app", "actor": "outsider",
        }
        with tempfile.TemporaryDirectory() as d:
            store = Path(d)
            path = store / "app.json"
            path.write_text(json.dumps({"events": {eid: event}, "state": {}}))
            logs = []
            col = uc.RepoCollector("acme/app", store, self._ff(), logs.append)
            self.assertNotIn(eid, col.ev)
            self.assertTrue(any("drop stored" in line and eid in line for line in logs))
            col.save()
            self.assertNotIn(eid, json.loads(path.read_text())["events"])


class StoredCiOthersReclaim(unittest.TestCase):
    """Fixture: CI rows already stored as Others. Unmapped must not be dropped; a mapped actor is reclaimed."""

    def _load(self, env):
        fixture = HERE / "fixtures" / "ci_others_store.json"
        code = (
            "import json,sys,tempfile; from pathlib import Path; sys.path.insert(0,%r); import live_collect as c\n"
            "raw=json.loads(Path(%r).read_text()); d=Path(tempfile.mkdtemp()); p=d/'app.json'; p.write_text(json.dumps(raw))\n"
            "logs=[]; rc=c.RepoCollector('acme/app', d, type('FF',(),{'CT':None})(), logs.append); rc.save()\n"
            "saved=json.loads(p.read_text())['events']\n"
            "print(json.dumps({'ids':sorted(rc.ev),'drop':(rc.ev.get('acme/app:run:drop') or {}).get('from'),"
            "'reclaim':(rc.ev.get('acme/app:run:reclaim') or {}).get('from'),"
            "'saved_drop':(saved.get('acme/app:run:drop') or {}).get('from'),"
            "'saved_reclaim':(saved.get('acme/app:run:reclaim') or {}).get('from'),"
            "'drops':[x for x in logs if 'drop stored' in x]}))"
        ) % (str(FEED_DIR), str(fixture))
        out = subprocess.run([sys.executable, "-c", code], env=env, capture_output=True, text=True)
        self.assertEqual(out.returncode, 0, out.stderr)
        return json.loads(out.stdout)

    def test_fixture_drop_and_reclaim(self):
        base = dict(os.environ)
        base.pop("LIVE_NODE_MAP", None)
        base.pop("LIVE_SHOW_UNMAPPED", None)
        dropped = self._load(base)
        self.assertEqual(dropped["ids"], ["acme/app:run:drop", "acme/app:run:reclaim"])
        self.assertEqual(dropped["drop"], "CI")
        self.assertEqual(dropped["reclaim"], "CI")
        self.assertEqual(dropped["saved_drop"], "CI")
        self.assertEqual(dropped["saved_reclaim"], "CI")
        self.assertEqual(dropped["drops"], [])

        mapped = dict(base, LIVE_NODE_MAP='{"reclaim-bot[bot]":"forge"}')
        got = self._load(mapped)
        self.assertEqual(got["ids"], ["acme/app:run:drop", "acme/app:run:reclaim"])
        self.assertEqual(got["drop"], "CI")
        self.assertEqual(got["saved_drop"], "CI")
        self.assertEqual(got["reclaim"], "forge")
        self.assertEqual(got["saved_reclaim"], "forge")
        self.assertEqual(got["drops"], [])


class StoredCiSeatCredit(unittest.TestCase):
    """Live 2026-10-20 rows: from is GitHub even when the actor is forge0x1[bot] or the app maps."""

    def _ff(self):
        from zoneinfo import ZoneInfo
        return type("FF", (), {"CT": ZoneInfo("America/Chicago")})()

    def test_fixture_rewrites_github_and_ci_from_actor_or_app(self):
        self.enterContext(mock.patch.object(uc, "SHOW_UNMAPPED", False))
        removed = uc.NODE_LC.pop("cursor[bot]", None)
        self.addCleanup(lambda: removed is not None and uc.NODE_LC.__setitem__("cursor[bot]", removed))
        self.enterContext(mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge", "htafolla": "Blaze", "github-actions[bot]": "CI"}, clear=False))
        raw = json.loads((HERE / "fixtures" / "ci_github_store.json").read_text())
        with tempfile.TemporaryDirectory() as d:
            store = Path(d)
            (store / "xray.json").write_text(json.dumps(raw))
            col = uc.RepoCollector("0xRayAI/xray", store, self._ff(), lambda *_a: None)
            got = {eid.split(":")[-1]: col.ev[eid]["from"] for eid in raw["events"]}
            self.assertEqual(got["forge"], "forge")
            self.assertEqual(got["cursor"], "GitHub")
            self.assertEqual(got["blaze"], "Blaze")
            self.assertEqual(got["actions"], "GitHub")
            self.assertEqual(got["app"], "forge")
            col.put("0xRayAI/xray:run:new", "2026-10-20T16:00:00Z", "CI", "GitHub", "workflow_run", "run ci",
                    "https://github.com/0xRayAI/xray/actions/runs/9", None, actor="forge0x1[bot]")
            col.put("0xRayAI/xray:run:bugbot", "2026-10-20T16:01:00Z", "CI", "GitHub", "workflow_run", "run ci",
                    "https://github.com/0xRayAI/xray/actions/runs/10", None, actor="cursor[bot]")
            self.assertEqual(col.ev["0xRayAI/xray:run:new"]["from"], "forge")
            self.assertEqual(col.ev["0xRayAI/xray:run:bugbot"]["from"], "CI")
            self.assertIn("0xRayAI/xray:run:bugbot", col.ev)

    def test_flow_uses_the_actor_seat(self):
        import live_flow
        self.enterContext(mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge"}, clear=False))
        removed = uc.NODE_LC.pop("cursor[bot]", None)
        self.addCleanup(lambda: removed is not None and uc.NODE_LC.__setitem__("cursor[bot]", removed))
        flow = live_flow.Flow({}, lambda login: uc.node(login))
        forge = {"id": "run:f", "kind": "workflow_run", "from": "GitHub", "to": "GitHub", "repo": "0xRayAI/xray",
                 "actor": "forge0x1[bot]", "label": "run"}
        bugbot = {"id": "run:c", "kind": "workflow_run", "from": "GitHub", "to": "GitHub", "repo": "0xRayAI/xray",
                  "actor": "cursor[bot]", "label": "run"}
        flow.apply([forge, bugbot])
        self.assertEqual(forge["from"], "forge")
        self.assertEqual(forge["hops"][0], "forge")
        self.assertEqual(bugbot["from"], "GitHub")


class SeatTrailer(unittest.TestCase):
    def test_trailer_overrides_login_map(self):
        self.assertEqual(uc.seat_trailer("fix x\n\nbody\nSeat: mill\n"), "mill")
        self.assertIsNone(uc.seat_trailer("fix x\n\nno seat here"))
        with tempfile.TemporaryDirectory() as d:
            from zoneinfo import ZoneInfo
            from unittest import mock
            ff = type("FF", (), {"CT": ZoneInfo("America/Chicago")})
            self.enterContext(mock.patch.object(uc, "SHOW_UNMAPPED", True))
            self.enterContext(mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge"}))
            col = uc.RepoCollector("acme/app", Path(d), ff, lambda *a: None)
            col.commit_event("a" * 40, "2026-10-13T15:00:00Z", "feat: y\n\nSeat: mill", "forge0x1[bot]", "main")
            col.commit_event("b" * 40, "2026-10-13T15:01:00Z", "feat: z", "rando-login", "main")
            got = {e["sha"][:1]: e.get("credit") for e in col.ev.values()}
            self.assertEqual(got["a"], "mill")
            self.assertEqual(got["b"], "other")


class Logins(unittest.TestCase):
    def test_graphql_bot_suffix(self):
        self.assertEqual(uc.gql_login({"login": "railway-app", "__typename": "Bot"}), "railway-app[bot]")
        self.assertEqual(uc.gql_login({"login": "lead-alt", "__typename": "User"}), "lead-alt")
        for login in ("lead-alt", "LEAD-ALT", "lead-login", "Lead-Login"):   # Lead's logins -> Lead node
            self.assertEqual(uc.node(login), "Lead")
        self.assertEqual((uc.node("builder-app[bot]"), uc.node("someone"), uc.node(None)), ("Builder", "Others", "GitHub"))
        for login in ("cursoragent", "CursorAgent", "cursor-agent", "cursoragent[bot]"):    # Cursor cloud agents
            self.assertEqual(uc.node(login), "CloudAgents")
        self.assertEqual((uc.node("cursor[bot]"), uc.node("railway-app[bot]")), ("Others", "Others"))   # Bugbot, Railway app
        self.assertIsNone(uc.gql_login(None))

    def test_commit_login(self):
        self.assertEqual(uc.commit_login({"author": {"name": "builder-app[bot]", "user": None}}), "builder-app[bot]")
        self.assertEqual(uc.commit_login({"author": {"name": "H T", "user": {"login": "lead-login"}}}), "lead-login")
        self.assertIsNone(uc.commit_login({"author": {"name": "Someone", "user": None}}))

    def test_nodes(self):
        self.assertEqual(uc.node("builder-app[bot]"), "Builder")
        self.assertEqual(uc.node("reviewer-app"), "Reviewer")
        self.assertEqual(uc.node("some-new-app[bot]"), "Others")   # not filtered out


class _H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body = b'{"status":"ok","provider":"SECRET-PROVIDER","model":"SECRET-MODEL"}'
        self.send_response(int(self.path.strip("/") or 200)); self.send_header("Content-Length", str(len(body)))
        self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass


class Health(unittest.TestCase):
    def test_status_only_never_reads_body(self):
        import live_mesh as um
        srv = http.server.HTTPServer(("127.0.0.1", 0), _H)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        try:
            port = srv.server_address[1]
            self.assertEqual(um._status_only(f"http://127.0.0.1:{port}/200"), 200)
            self.assertEqual(um._status_only(f"http://127.0.0.1:{port}/503"), 503)
            with tempfile.TemporaryDirectory() as d:
                um.HEALTH_URLS[:] = [f"http://127.0.0.1:{port}/200"]
                args = type("A", (), {"health_every": 0})()
                ev = um.health_events(args, Path(d) / "h.json")
                ev2 = um.health_events(args, Path(d) / "h.json")   # unchanged code -> no new event
                self.assertEqual(len(ev), 1); self.assertEqual(len(ev2), 1)
                blob = json.dumps(ev) + (Path(d) / "h.json").read_text()
                self.assertNotIn("SECRET", blob); self.assertNotIn("provider", blob)
                self.assertEqual(ev[0]["http_status"], 200)
        finally:
            srv.shutdown()


class HeaderRepo(unittest.TestCase):
    def test_header_repo_is_xray_not_the_first_org_repo(self):
        import live_mesh as um
        self.assertEqual(um.primary_repo(["0xRayAI/0xray-moltbook", "0xRayAI/repertoire", "0xRayAI/xray"]), "0xRayAI/xray")
        self.assertEqual(um.primary_repo(["0xRayAI/0xray-moltbook"]), "0xRayAI/0xray-moltbook")


class Stream(unittest.TestCase):
    def test_jsonl_appends_only_new_or_changed(self):
        import live_mesh as um
        with tempfile.TemporaryDirectory() as d:
            out = Path(d) / "live-events.json"
            e = {"id": "a", "t_ct": "2026-10-08T10:00:00-05:00", "kind": "workflow_run", "status": "in_progress"}
            self.assertEqual(um.write({"events": [e]}, out), 1)
            self.assertEqual(um.write({"events": [e]}, out), 0)          # same content -> no duplicate
            self.assertEqual(um.write({"events": [dict(e, status="completed")]}, out), 1)   # changed -> appended
            self.assertEqual(len(out.with_suffix(".jsonl").read_text().splitlines()), 2)



class BackfillMissingBranch(unittest.TestCase):
    """A repo without `develop` (GraphQL ref: null) must not pause backfill forever."""
    def test_missing_branch_completes(self):
        class FF: CT = None
        class C:
            def gql(self, q, v):
                if "ref" in v:
                    if v["ref"] == "refs/heads/develop":
                        return {"repository": {"ref": None}}
                    return {"repository": {"ref": {"target": {"history": {
                        "totalCount": 0, "pageInfo": {"hasNextPage": False, "endCursor": None}, "nodes": []}}}}}
                return {"repository": {"pullRequests": {"pageInfo": {"hasNextPage": False, "endCursor": None},
                                                        "nodes": []}}}
        with tempfile.TemporaryDirectory() as d:
            rc = uc.RepoCollector("acme-org/app", Path(d), FF(), lambda m: None)
            self.assertTrue(rc.backfill(C(), time.time() + 30))

    def test_repo_not_visible_raises_clearly(self):
        class FF: CT = None
        class C:
            def gql(self, q, v):
                return {"repository": None}
        with tempfile.TemporaryDirectory() as d:
            rc = uc.RepoCollector("acme-org/app", Path(d), FF(), lambda m: None)
            with self.assertRaisesRegex(RuntimeError, "404"):
                rc.backfill(C(), time.time() + 30)


class NodeMapEnv(unittest.TestCase):
    """LIVE_NODE_MAP maps a fleet's logins to its own seats without editing the kit."""
    def test_env_map_applies(self):
        import importlib, subprocess
        code = ("import sys; sys.path.insert(0, %r); import live_collect as c; "
                "print(c.node('Forge0x1[bot]'), c.node('builder-app[bot]'), c.node('stranger'))") % str(FEED_DIR)
        env = dict(os.environ, LIVE_NODE_MAP='{"forge0x1[bot]": "forge"}')
        out = subprocess.run([sys.executable, "-c", code], env=env, capture_output=True, text=True, check=True).stdout.split()
        self.assertEqual(out, ["forge", "Builder", "Others"])

    def test_bad_map_ignored(self):
        import subprocess
        code = "import sys; sys.path.insert(0, %r); import live_collect as c; print(c.node('forge0x1[bot]'))" % str(FEED_DIR)
        env = dict(os.environ, LIVE_NODE_MAP='{not json')
        out = subprocess.run([sys.executable, "-c", code], env=env, capture_output=True, text=True, check=True).stdout.strip()
        self.assertEqual(out, "Others")


def _sub(code, **env):
    import subprocess
    e = dict(os.environ); e.pop("LIVE_SHOW_UNMAPPED", None); e.pop("LIVE_NODE_MAP", None); e.update(env)
    pre = "import sys, json, tempfile; from pathlib import Path; sys.path.insert(0, %r); import live_collect as c\nclass FF: CT = None\n" % str(FEED_DIR)
    return subprocess.run([sys.executable, "-c", pre + code], env=e, capture_output=True, text=True, check=True).stdout.strip()


class FleetOnly(unittest.TestCase):
    """Logins outside the node map never reach the feed (login + title leak) unless LIVE_SHOW_UNMAPPED=1."""
    PUT = ("rc = c.RepoCollector('acme-org/app', Path(tempfile.mkdtemp()), FF(), lambda m: None)\n"
           "rc.commit_event('a'*40, '2026-10-12T10:00:00-05:00', 'secret title', 'stranger', 'main')\n"
           "rc.commit_event('b'*40, '2026-10-12T10:00:00-05:00', 'ok', 'builder-app[bot]', 'main')\n"
           "print(sorted(e['from'] for e in rc.ev.values()))")

    def test_unmapped_dropped_by_default(self):
        self.assertEqual(_sub(self.PUT), "['Builder']")

    def test_opt_in_shows_others(self):
        self.assertEqual(_sub(self.PUT, LIVE_SHOW_UNMAPPED="1"), "['Builder', 'Others']")

    def test_stored_unmapped_dropped_on_load(self):
        code = ("d = Path(tempfile.mkdtemp()); (d / 'app.json').write_text(json.dumps({'events': {"
                "'x': {'id': 'x', 'from': 'Others', 'to': 'GitHub', 'actor': 'stranger'},"
                "'y': {'id': 'y', 'from': 'Builder', 'to': 'GitHub'}}}))\n"
                "rc = c.RepoCollector('acme-org/app', d, FF(), lambda m: None); print(sorted(rc.ev))")
        self.assertEqual(_sub(code), "['y']")

    def test_fleet_only_covers_hops_and_upstream(self):
        code = ("ev = [{'from': 'Builder', 'to': 'GitHub', 'hops': ['Builder', 'Others', 'GitHub'], 'src_file': 'github-api'},"
                " {'from': 'Upstream', 'to': 'GitHub', 'external': 'upstream', 'actor': 'stranger'},"
                " {'from': 'Upstream', 'to': 'GitHub', 'external': 'upstream', 'kind': 'merged'},"
                " {'from': 'Builder', 'to': 'GitHub'},"
                " {'from': 'Others', 'to': 'GitHub', 'kind': 'lab_bug', 'src_file': 'lab'},"
                " {'from': 'Builder', 'to': 'Others', 'kind': 'prompt_message'}]\n"
                "print(len(c.fleet_only(ev)))")
        self.assertEqual(_sub(code), "4")
        self.assertEqual(_sub(code, LIVE_SHOW_UNMAPPED="1"), "6")

    def test_non_string_map_values_ignored(self):
        code = "print(c.node('x[bot]'), c.node('y[bot]'))"
        self.assertEqual(_sub(code, LIVE_NODE_MAP='{"x[bot]": null, "y[bot]": 5}').split(), ["Others", "Others"])

    def test_feed_pass_filters_before_board(self):
        src = (FEED_DIR / "live_mesh.py").read_text()
        self.assertLess(src.index("uc.fleet_only(uniq)"), src.index("board_wave(uniq"))


class DeployKit(unittest.TestCase):
    APP = HERE.parent / "app"

    def test_deploy_ships_every_server_import(self):
        imports = set(__import__("re").findall(r"from '\./([\w.-]+\.mjs)'", (self.APP / "server.mjs").read_text()))
        self.assertTrue(imports)
        dep, dock = (self.APP / "deploy.sh").read_text(), (self.APP / "Dockerfile").read_text()
        for f in imports:
            self.assertIn(f, dep); self.assertIn(f, dock)
        for f in __import__("re").findall(r'"\$APP"/([\w.-]+)', dep):
            self.assertTrue((self.APP / f).exists(), f"deploy.sh copies missing {f}")
        self.assertIn("COPY owner-name", dock)
        self.assertIn('"$DST/owner-name"', dep)
        self.assertNotIn("Blaze", (self.APP / "owner-name.sh").read_text())
        self.assertNotIn("Blaze", dep)
        house = Path(tempfile.mkdtemp()) / "HOUSE.md"
        house.write_text("## Notes\nname: Other\n\n## Owner\nname: Ada\n\n## Later\nname: Zed\n", encoding="utf-8")
        out = __import__("subprocess").run(["bash", str(self.APP / "owner-name.sh"), str(house)], capture_output=True, text=True, check=True)
        self.assertEqual(out.stdout, "Ada\n")

    def test_server_passes_fleet_env_to_collector(self):
        src = (self.APP / "server.mjs").read_text()
        for k in ("LIVE_NODE_MAP", "LIVE_BRAND", "LIVE_BRAND_RE", "LIVE_SHOW_UNMAPPED"):
            self.assertIn(f"'{k}'", src)


class BoardCacheFleetOnly(unittest.TestCase):
    """The board's inbox event cache never expires; old unmapped entries must not become cards."""
    CODE = ("import os; d = Path(tempfile.mkdtemp()); f = d / 'inbox-events.json'\n"
            "f.write_text(json.dumps({'events': {"
            "'a': {'id': 'a', 'repo': 'acme-org/app', 'number': 1, 'kind': 'pr_open', 'from': 'Others', 'to': 'GitHub',"
            " 'title': 'SECRET stranger PR', 't_ct': '2026-10-12T10:00:00-05:00', 'actor': 'stranger'},"
            "'b': {'id': 'b', 'repo': 'acme-org/app', 'number': 2, 'kind': 'pr_open', 'from': 'Builder', 'to': 'GitHub',"
            " 'title': 'fleet PR', 't_ct': '2026-10-12T10:00:00-05:00'}}}))\n"
            "os.environ['INBOX_CACHE'] = str(f)\n"
            "import live_board\n"
            "print(json.dumps([e.get('title') for e in live_board._events([])]))")

    def test_cache_unmapped_hidden(self):
        out = _sub(self.CODE)
        self.assertNotIn("SECRET", out)
        self.assertIn("fleet PR", out)

    def test_cache_opt_in_shows(self):
        self.assertIn("SECRET", _sub(self.CODE, LIVE_SHOW_UNMAPPED="1"))


class HostModeBoard(unittest.TestCase):
    """Host-only installs (LIVE_MODE=github, no box pass) still get a board from the GitHub events they collect."""
    def test_server_prefers_collector_board(self):
        src = (HERE.parent / "app" / "server.mjs").read_text()
        self.assertIn("g?.board || b?.board", src)
        self.assertNotIn("boxBoardLive", src)
        self.assertNotIn("BOARD_BOX_STALE_MS", src)

    def test_board_from_github_events(self):
        code = ("import os; os.environ['INBOX_CACHE'] = str(Path(tempfile.mkdtemp()) / 'none.json')\n"
                "import live_board\n"
                "ev = [{'id': 'acme-org/app#5:open', 'repo': 'acme-org/app', 'number': 5, 'kind': 'pr_open', 'from': 'Builder',"
                " 'to': 'GitHub', 'title': 'fleet PR five', 'source': 'https://github.com/acme-org/app/pull/5',"
                " 't_ct': '2026-10-12T10:00:00-05:00', 'pr_state': 'open'}]\n"
                "m = live_board.run(ev, write=False)\n"
                "print(json.dumps([c['title'] for c in m['cards']]))")
        self.assertIn("fleet PR five", _sub(code))


class GithubSourcedWidened(unittest.TestCase):
    def test_author_only_and_github_star_sources_filtered(self):
        code = ("ev = [{'from': 'Others', 'to': 'GitHub', 'author': 'stranger'},"
                " {'from': 'GitHub', 'to': 'Others', 'src_file': 'github-deployments'},"
                " {'from': 'Others', 'to': 'Builder', 'src_file': 'fleet/prompts'}]\n"
                "print(len(c.fleet_only(ev)))")
        self.assertEqual(_sub(code), "1")


class CommentsReachSeats(unittest.TestCase):
    """Bifrost: a comment on a PR or issue whose author is outside the fleet used to be dropped (to == Others);
    issue comments now carry the issue author's node so they reach that seat."""
    CODE = ("rc = c.RepoCollector('acme-org/app', Path(tempfile.mkdtemp()), FF(), lambda m: None)\n"
            "rc.st['prs']['5'] = {'author': 'stranger', 'merged_at': '2026-10-12T09:00:00Z', 'state': 'closed'}\n"
            "rc.st.setdefault('issues', {}).update({'6': 'builder-app[bot]', '7': 'stranger'})\n"
            "rows = [{'id': 1, 'issue_url': 'u/issues/5', 'html_url': 'https://github.com/acme-org/app/pull/5#c1',"
            " 'user': {'login': 'builder-app[bot]'}, 'body': 'late note', 'created_at': '2026-10-12T15:00:00Z', 'updated_at': '2026-10-12T15:00:00Z'},"
            " {'id': 2, 'issue_url': 'u/issues/6', 'html_url': 'https://github.com/acme-org/app/issues/6#c2',"
            " 'user': {'login': 'builder-app[bot]'}, 'body': 'x', 'created_at': '2026-10-12T15:01:00Z', 'updated_at': '2026-10-12T15:01:00Z'}]\n"
            "rc.paged = lambda cl, path, params, key, stop=None, **k: iter(rows if path.endswith('/issues/comments') else [])\n"
            "rc._etag_new = None; rc.st['bf']['comments:critic3'] = True\n"
            "rc.poll_comments(None)\n"
            "print(json.dumps([sorted([e['kind'], e['to'], bool(e.get('pr_merged'))] for e in rc.ev.values() if 'comment' in e['kind']),"
            " rc.issue_node(6), rc.issue_node(7)]))")

    def test_outside_author_pr_comment_kept_and_issue_comment_targets_author(self):
        got = json.loads(_sub(self.CODE))
        # the self-comment on #6 goes to GitHub (put: from == to); issue_node still names the author's seat
        self.assertEqual(got, [[["issue_comment", "GitHub", False], ["pr_comment", "GitHub", True]], "Builder", "GitHub"])


class AbsentBranchCommits(unittest.TestCase):
    def test_poll_commits_404_marks_absent_and_skips(self):
        code = ("import urllib.error\n"
                "rc = c.RepoCollector('acme-org/app', Path(tempfile.mkdtemp()), FF(), lambda m: None)\n"
                "calls = []\n"
                "def paged(cl, path, params, key, stop=None, **k):\n"
                "    calls.append(params['sha'])\n"
                "    if params['sha'] == 'develop': raise urllib.error.HTTPError('u', 404, 'Not Found', {}, None)\n"
                "    return iter(())\n"
                "rc.paged = paged; rc._etag_new = None\n"
                "rc.poll_commits(None); rc.poll_commits(None)\n"
                "print(json.dumps(calls))")
        self.assertEqual(json.loads(_sub(code)), ["develop", "main", "main"])

if __name__ == "__main__":
    unittest.main()


class LiveGuardTest(unittest.TestCase):
    def test_dev_refuses_live_out(self):
        import live_mesh
        with self.assertRaises(SystemExit):
            live_mesh.guard_out("/srv/live/run/feed/live-events.json")


class IncrementalCITest(unittest.TestCase):
    def test_stale_ci_marked_done_without_fetch(self):
        import live_collect as uc
        from datetime import datetime, timezone
        from zoneinfo import ZoneInfo
        class FF:
            CT = ZoneInfo('America/Chicago')
            @staticmethod
            def log(*a, **k): pass
        with tempfile.TemporaryDirectory() as d:
            col = uc.RepoCollector('example-org/x', Path(d), FF, FF.log)
            old = datetime.fromtimestamp(time.time() - 3 * 3600, timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
            sha = 'ab' * 20
            col.st['ci'][sha] = {'date': old, 'done': False, 'last': 0}
            calls = []
            col.ci_rest = lambda c, s: calls.append(s)
            col.refresh_ci(object(), time.time() + 30, limit=6)
            self.assertTrue(col.st['ci'][sha]['done'])
            self.assertEqual(calls, [])   # stale closed locally; no REST


class AuthExpiryTest(unittest.TestCase):
    """Paused box -> token past its 1 h life -> 401s. The feed must exit (re-mint), never write a stale feed."""
    def _http_error(self, code):
        import urllib.error, io
        return urllib.error.HTTPError("https://api.github.com/x", code, "x", {}, io.BytesIO(b""))

    def test_rest_401_raises_auth_expired(self):
        import live_collect as uc
        from unittest import mock
        c = uc.Client("t")
        with mock.patch("urllib.request.urlopen", side_effect=self._http_error(401)):
            with self.assertRaises(uc.AuthExpired):
                c.rest("/repos/a/b/pulls")
        self.assertFalse(issubclass(uc.AuthExpired, OSError))   # per-step handlers must not swallow it

    def test_gql_401_raises_auth_expired(self):
        import live_collect as uc
        from unittest import mock
        with mock.patch("urllib.request.urlopen", side_effect=self._http_error(401)):
            with self.assertRaises(uc.AuthExpired):
                uc.Client("t").gql("query{x}", {})

    def test_collector_run_propagates_auth_expired(self):
        import live_collect as uc
        from unittest import mock
        from zoneinfo import ZoneInfo
        class FF:
            CT = ZoneInfo("America/Chicago")
            @staticmethod
            def log(*a, **k): pass
        with tempfile.TemporaryDirectory() as d:
            col = uc.RepoCollector("example-org/x", Path(d), FF, FF.log)
            with mock.patch("urllib.request.urlopen", side_effect=self._http_error(401)):
                with self.assertRaises(uc.AuthExpired):
                    col.run(uc.Client("t"), time.time() + 5)

    def test_token_age_guard_uses_wall_clock(self):
        import live_mesh
        from unittest import mock
        with mock.patch.dict(os.environ, {"LIVE_TOKEN_MINTED": str(int(time.time()) - 51 * 60)}):
            with self.assertRaises(SystemExit) as cm:
                live_mesh.token_check()
            self.assertEqual(cm.exception.code, live_mesh.EXIT_REMINT)
        with mock.patch.dict(os.environ, {"LIVE_TOKEN_MINTED": str(int(time.time()) - 60)}):
            live_mesh.token_check()   # fresh: no exit


class StoredNodeMap(unittest.TestCase):
    """A LIVE_NODE_MAP change relabels events already in the store."""

    def test_stored_actor_follows_current_map(self):
        code = (
            "import json,sys,tempfile; from pathlib import Path; sys.path.insert(0,%r); import live_collect as c\n"
            "d=Path(tempfile.mkdtemp()); (d/'app.json').write_text(json.dumps({'events':{"
            "'x':{'id':'x','from':'Others','to':'GitHub','actor':'my-builder[bot]','src_file':'github-api'},"
            "'y':{'id':'y','from':'Others','to':'GitHub','author':'stranger','src_file':'github-api'},"
            "'z':{'id':'z','from':'GitHub','to':'Example','actor':'my-builder[bot]','src_file':'github-api'},"
            "'w':{'id':'w','from':'Builder','to':'GitHub','author':'my-builder[bot]','src_file':'github-api'}}}))\n"
            "class FF: CT=None\n"
            "rc=c.RepoCollector('acme-org/app', d, FF(), lambda m: None)\n"
            "print(' '.join(sorted(rc.ev)), rc.ev['x']['from'], rc.ev['z']['from'], rc.ev['w']['from'])"
        ) % str(FEED_DIR)
        env = dict(os.environ, LIVE_NODE_MAP='{"my-builder[bot]":"Maker"}')
        out = subprocess.run([sys.executable, "-c", code], env=env, capture_output=True, text=True)
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertEqual(out.stdout.split(), ["w", "x", "z", "Maker", "GitHub", "Maker"])


class GithubModeBoard(unittest.TestCase):
    def test_github_mode_builds_board_from_events(self):
        code = (
            "import os,sys,tempfile; from pathlib import Path\n"
            "os.environ['LIVE_MODE']='github'; os.environ['GH_TOKEN']='t'\n"
            "sys.path.insert(0,%r)\n"
            "import live_mesh\n"
            "ev={'id':'1','t_ct':'2026-10-12T10:00:00-05:00','from':'Builder','to':'GitHub','kind':'pr_open',"
            "'direction':'internal','label':'opened','source':'https://github.com/acme-org/app/pull/1',"
            "'src_file':'github-api','repo':'acme-org/app','number':1,'title':'ship','pr_state':'open'}\n"
            "class Col:\n"
            "    def __init__(self):\n"
            "        self.ev={'1':ev}; self.st={'prs':{},'gaps':{}}\n"
            "    def run(self,c,deadline):\n"
            "        return True\n"
            "live_mesh.COLLECTORS['acme-org/app']=Col()\n"
            "live_mesh.uc.open_numbers=lambda *a, **k: {}\n"
            "class A:\n"
            "    repos=['acme-org/app']; health=None; health_every=60; health_state='/tmp/unused-health.json'\n"
            "A.out=str(Path(tempfile.mkdtemp())/'github-events.json')\n"
            "feed=live_mesh.build(A(), None)\n"
            "print(any(c.get('number')==1 for c in (feed.get('board') or {}).get('cards') or []))\n"
        ) % str(FEED_DIR)
        out = subprocess.run([sys.executable, "-c", code], env=dict(os.environ), capture_output=True, text=True)
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertEqual(out.stdout.strip(), "True")


class Mentions(unittest.TestCase):
    def test_handles_only_code_skipped(self):
        import live_collect as lc
        self.assertEqual(lc.mentions("hi @Forge and @critic0x[bot], not `@mill` or a@b.com"), ["critic0x[bot]", "forge"])
        self.assertIsNone(lc.mentions(None))


class CursorBotMentions(unittest.TestCase):
    """cursor[bot] is unmapped (Others). A comment that @-mentions a seat is kept; a bare one is not."""

    def setUp(self):
        self.enterContext(mock.patch.object(uc, "SHOW_UNMAPPED", False))
        removed = uc.NODE_LC.pop("cursor[bot]", None)
        self.addCleanup(lambda: removed is not None and uc.NODE_LC.__setitem__("cursor[bot]", removed))
        self.assertEqual(uc.node("cursor[bot]"), "Others")

    def _put(self, col, eid, kind, body, number=508):
        from datetime import timezone
        t = datetime.now(timezone.utc).replace(microsecond=0).strftime("%Y-%m-%dT%H:%M:%SZ")
        col.put(eid, t, uc.node("cursor[bot]"), "Blaze", kind,
                f"cursor[bot] comment · xray #{number}",
                f"https://github.com/0xRayAI/xray/pull/{number}#issuecomment-1",
                number, actor="cursor[bot]", mentions=uc.mentions(body))

    def test_mention_reaches_arch1_inbox(self):
        col = _collector("0xRayAI/xray")
        self.addCleanup(col._tmp.cleanup)
        eid = "0xRayAI/xray#508:comment:6318087435"
        self._put(col, eid, "pr_comment", "@arch10x Arch1, please review the stems")
        ev = col.ev[eid]
        self.assertEqual(ev["from"], "GitHub")
        self.assertEqual(ev["actor"], "cursor[bot]")
        self.assertEqual(ev["mentions"], ["arch10x"])
        for kind in ("issue_comment", "review_comment"):
            key = f"0xRayAI/xray#508:{kind}"
            self._put(col, key, kind, "@arch10x again")
            self.assertEqual(col.ev[key]["from"], "GitHub")
            self.assertEqual(col.ev[key]["actor"], "cursor[bot]")
        with tempfile.TemporaryDirectory() as d:
            run = Path(d)
            (run / "feed").mkdir()
            (run / "fleet").mkdir()
            env = dict(os.environ, MESH_RUN=str(run), LIVE_BOARD="off")
            feed = run / "feed" / "live-events.json"
            seed = {"id": "0xRayAI/xray#1:open", "t_ct": "2020-01-01T00:00:00-06:00", "kind": "pr_open",
                    "repo": "0xRayAI/xray", "number": 1, "label": "old"}
            feed.write_text(json.dumps({"events": [seed]}))
            go = lambda: subprocess.run([sys.executable, "-B", str(FEED_DIR / "inbox_pass.py"), "pass"],
                                        env=env, capture_output=True, text=True, check=True).stdout.strip()
            self.assertEqual(go(), "0 0")
            feed.write_text(json.dumps({"events": [seed, ev]}))
            self.assertNotEqual(go().split()[0], "0")
            box = run / "feed" / "inbox-spool" / "arch1.jsonl"
            lines = [json.loads(x) for x in box.read_text().splitlines()]
            self.assertIn(eid, [line["id"] for line in lines])

    def test_comment_without_mention_is_dropped(self):
        col = _collector("0xRayAI/xray")
        self.addCleanup(col._tmp.cleanup)
        for kind in ("pr_comment", "issue_comment", "review_comment"):
            eid = f"0xRayAI/xray#508:{kind}:silent"
            self._put(col, eid, kind, "please look, no handle")
            self.assertNotIn(eid, col.ev, kind)

    def test_comments_rewind_once_across_today(self):
        from datetime import timedelta, timezone
        col = _collector("0xRayAI/xray")
        self.addCleanup(col._tmp.cleanup)
        col.st["bf"]["comments:critic3"] = True
        start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        comment_at = (start + timedelta(minutes=1)).strftime("%Y-%m-%dT%H:%M:%SZ")
        later = (start + timedelta(hours=23)).strftime("%Y-%m-%dT%H:%M:%SZ")
        col.st["cur"]["comments"] = later
        col.st["etags"]["comments"] = "W/old"
        cm = {"id": 6318087435, "issue_url": "https://api.github.com/repos/0xRayAI/xray/issues/508",
              "html_url": "https://github.com/0xRayAI/xray/pull/508#issuecomment-6318087435",
              "user": {"login": "cursor[bot]"}, "body": "@arch10x Arch1, please review",
              "created_at": comment_at, "updated_at": comment_at}

        class C:
            def __init__(self):
                self.etag = "missing"
            def rest(self, path, params=None, etag=None, essential=True):
                self.etag = etag
                return 200, [cm], "W/new", None

        client = C()
        col.poll_comments(client)
        eid = "0xRayAI/xray#508:comment:6318087435"
        self.assertIsNone(client.etag)
        self.assertTrue(col.st["bf"].get("comments:cursorbot"))
        self.assertEqual(col.ev[eid]["actor"], "cursor[bot]")
        self.assertEqual(col.ev[eid]["from"], "GitHub")
        self.assertEqual(col.ev[eid]["mentions"], ["arch10x"])
        col.st["etags"]["comments"] = "W/keep"
        col.st["cur"]["comments"] = later
        cm2 = dict(cm, id=2)

        class C2:
            def __init__(self):
                self.etag = "missing"
            def rest(self, path, params=None, etag=None, essential=True):
                self.etag = etag
                return 200, [cm2], "W/keep", None

        again = C2()
        col.poll_comments(again)
        self.assertEqual(again.etag, "W/keep")
        self.assertNotIn("0xRayAI/xray#508:comment:2", col.ev)



class SeatNameNotLogin(unittest.TestCase):
    """B1 (#326): a GitHub login that equals a seat name is a stranger; only a no-User git name maps to the seat."""

    def test_stranger_logins_stay_other(self):
        import live_collect as lc
        for login in ("arch1", "blinky", "Mill", "herald"):
            if login.lower() in lc.NODE_LC:
                continue
            self.assertEqual(lc.credit(login), "other")
            self.assertEqual(lc.node(login), "Others")

    def test_git_name_without_user_is_the_seat(self):
        import live_collect as lc
        login = lc.commit_login({"author": {"name": "blinky", "user": None}})
        self.assertEqual(lc.credit(login), "blinky")
        self.assertEqual(lc.node(login), "blinky")
        self.assertEqual(lc.commit_login({"author": {"name": "x", "user": {"login": "blinky"}}}), "blinky")


def _collector(repo="acme/app"):
    from zoneinfo import ZoneInfo
    ff = type("FF", (), {"CT": ZoneInfo("America/Chicago")})
    d = tempfile.TemporaryDirectory()
    col = uc.RepoCollector(repo, Path(d.name), ff, lambda *a: None)
    col._tmp = d
    return col


class CardLifecycle(unittest.TestCase):
    """Each case fails if its collector fix is reverted."""

    def test_an_unmapped_push_is_kept(self):
        self.enterContext(mock.patch.object(uc, "SHOW_UNMAPPED", False))
        self.assertEqual(uc.node("someone"), "Others")
        col = _collector("example-org/app")
        col.pr_commit_event(416, "d9bcc0ae" + "ab" * 16, "2026-11-10T18:06:00Z", "fix the head", "someone")
        stored = col.ev["example-org/app#416:commit:" + "d9bcc0ae" + "ab" * 16]
        self.assertEqual(stored["kind"], "pr_commit")
        self.assertEqual(stored["from"], "GitHub")
        self.assertNotEqual(stored["from"], "Others")

    def test_review_keeps_the_commit_it_was_posted_on(self):
        col = _collector("0xRayAI/xray")
        col.st.setdefault("prs", {})["556"] = {"head": "0e96754" + "b" * 33, "author": "forge0x1[bot]"}
        posted = "302086e" + "a" * 33
        url = "https://github.com/0xRayAI/xray/pull/556#pullrequestreview-1"
        with mock.patch.dict(uc.NODE_LC, {"critic0x[bot]": "critic", "forge0x1[bot]": "forge"}):
            col.review_event(556, 1, "APPROVED", "2026-10-21T21:00:00Z", "critic0x[bot]", url, posted)
            ev = col.ev["0xRayAI/xray#556:review:1"]
            self.assertEqual(ev["sha"], posted)
            self.assertNotEqual(ev["sha"], col.st["prs"]["556"]["head"])
            col.st["prs"]["556"]["head"] = "0e96754" + "c" * 33
            col.review_event(556, 1, "APPROVED", "2026-10-21T21:00:00Z", "critic0x[bot]", url, posted)
            self.assertEqual(col.ev["0xRayAI/xray#556:review:1"]["sha"], posted)
            col.review_event(556, 1, "APPROVED", "2026-10-21T21:00:00Z", "critic0x[bot]", url)
            self.assertEqual(col.ev["0xRayAI/xray#556:review:1"]["sha"], posted)
            fresh = _collector("0xRayAI/xray")
            fresh.st.setdefault("prs", {})["556"] = {"head": "0e96754" + "d" * 33, "author": "forge0x1[bot]"}
            fresh.review_event(556, 2, "APPROVED", "2026-10-21T21:00:00Z", "critic0x[bot]", url)
            self.assertNotIn("sha", fresh.ev["0xRayAI/xray#556:review:2"])

    def test_enrich_reads_the_review_commit_id(self):
        col = _collector("0xRayAI/xray")
        col.st.setdefault("prs", {})["556"] = {"head": "0e96754" + "d" * 33, "author": "forge0x1[bot]"}
        col.st["enrich"] = {"556": True}
        posted = "302086e" + "e" * 33
        review = {"id": 7, "state": "APPROVED", "submitted_at": "2026-10-21T21:00:00Z",
                  "user": {"login": "critic0x[bot]"},
                  "html_url": "https://github.com/0xRayAI/xray/pull/556#pullrequestreview-7",
                  "commit_id": posted}

        class C:
            def rest(self, path, params=None):
                if str(path).endswith("/reviews"):
                    return 200, [review], None, None
                return 200, [], None, None

        with mock.patch.dict(uc.NODE_LC, {"critic0x[bot]": "critic", "forge0x1[bot]": "forge"}):
            col.enrich_prs(C(), limit=5)
        self.assertEqual(col.ev["0xRayAI/xray#556:review:7"]["sha"], posted)
        self.assertNotEqual(col.ev["0xRayAI/xray#556:review:7"]["sha"], col.st["prs"]["556"]["head"])

    def test_critic_logins_come_from_the_critic_seat(self):
        self.assertIn("critic0x[bot]", uc.CRITIC_LOGINS)
        self.assertIn("critic0x1[bot]", uc.CRITIC_LOGINS)
        self.assertNotIn("critic0x", uc.CRITIC_LOGINS)
        self.assertNotIn("critic0x1", uc.CRITIC_LOGINS)
        self.assertIn("reviewer-app[bot]", uc.CRITIC_LOGINS)
        self.assertNotIn("reviewer-app", uc.CRITIC_LOGINS)
        col = _collector()
        body = "**Reviewer: PASS: ready** @ abcdef1\n"
        cm = {"id": 9, "created_at": "2026-10-14T12:00:00Z", "updated_at": "2026-10-14T12:00:00Z",
              "html_url": "https://github.com/acme/app/pull/4", "issue_url": "https://api.github.com/repos/acme/app/issues/4",
              "user": {"login": "critic0x[bot]"}, "body": body}

        class C:
            token = "t"
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, [cm], "etag", None

        col.st["bf"]["comments:critic3"] = True
        col.st["prs"]["4"] = {"author": "forge0x1[bot]"}
        col.poll_comments(C())
        kinds = {e["kind"] for e in col.ev.values()}
        self.assertIn("critic_pass", kinds)

    def test_merged_credits_merged_by_not_the_author(self):
        col = _collector("example-org/app")
        pull = {"number": 8, "user": {"login": "forge0x1[bot]"}, "updated_at": "2026-10-14T17:00:00Z",
                "created_at": "2026-10-14T12:00:00Z", "html_url": "https://github.com/example-org/app/pull/8",
                "title": "land", "head": {"sha": "abc"}, "base": {"ref": "main"}, "state": "closed",
                "merged_at": "2026-10-14T16:00:00Z", "merged_by": {"login": "critic0x[bot]"},
                "merge_commit_sha": "deadbee", "draft": False, "body": "", "labels": []}

        class C:
            token = "t"
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, [pull], "etag", None

        with mock.patch.dict(uc.NODE_LC, {"critic0x[bot]": "critic", "forge0x1[bot]": "forge"}):
            col.poll_pulls(C())
        merged = col.ev["example-org/app#8:merged"]
        self.assertEqual(merged["actor"], "critic0x[bot]")
        self.assertEqual(merged["from"], "critic")
        self.assertEqual(merged["author"], "forge0x1[bot]")
        self.assertEqual(merged["merged_by"], "critic0x[bot]")

    def test_unmapped_merger_still_counts(self):
        """cursor[bot] maps to Others. The merge is still stored and counted."""
        from datetime import timedelta, timezone
        import live_board
        self.enterContext(mock.patch.object(uc, "SHOW_UNMAPPED", False))
        removed = uc.NODE_LC.pop("cursor[bot]", None)
        self.addCleanup(lambda: removed is not None and uc.NODE_LC.__setitem__("cursor[bot]", removed))
        self.assertEqual(uc.node("cursor[bot]"), "Others")
        col = _collector("example-org/app")
        now = datetime.now(timezone.utc).replace(microsecond=0)
        merged_at = (now - timedelta(hours=2)).strftime("%Y-%m-%dT%H:%M:%SZ")
        updated_at = (now - timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M:%SZ")
        created_at = (now - timedelta(hours=5)).strftime("%Y-%m-%dT%H:%M:%SZ")
        pull = self._pull(number=407, updated_at=updated_at, created_at=created_at, merged_at=merged_at,
                          merged_by={"login": "cursor[bot]"},
                          html_url="https://github.com/example-org/app/pull/407",
                          user={"login": "forge0x1[bot]"})

        class C:
            token = "t"
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, [pull], "etag", None

        col.st["cur"]["pulls"] = now.strftime("%Y-%m-%dT%H:%M:%SZ")
        col.st["bf"]["merged:day"] = True
        col.st["bf"]["author:seat"] = True
        with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge"}):
            uc.NODE_LC.pop("cursor[bot]", None)
            col.poll_pulls(C())
            eid = "example-org/app#407:merged"
            self.assertIn(eid, col.ev)
            merged = col.ev[eid]
            self.assertEqual(merged["actor"], "cursor[bot]")
            self.assertEqual(merged["merged_by"], "cursor[bot]")
            self.assertEqual(merged["from"], "GitHub")
            self.assertEqual(uc.fleet_only([merged]), [merged])
            counted = live_board.stats(list(col.ev.values()))
            self.assertEqual(counted["prs_merged_24h"], 1)
            self.assertIn("example-org/app#407", counted["prs_merged_24h_ids"])
            self.assertTrue(col.st["bf"].get("merged:actor"))
            old_id = "acme/app#407:merged"
            old = {"id": old_id, "t_ct": merged["t_ct"], "from": "Others", "to": "GitHub", "kind": "merged",
                   "label": "merged", "source": "u", "src_file": "github-api", "repo": "acme/app",
                   "number": 407, "actor": "cursor[bot]", "merged_by": "cursor[bot]"}
            with tempfile.TemporaryDirectory() as d:
                store = Path(d)
                (store / "app.json").write_text(json.dumps({"events": {old_id: old}, "state": {}}))
                loaded = uc.RepoCollector("acme/app", store, type("FF", (), {"CT": col.CT})(), lambda *_a: None)
                self.assertEqual(loaded.ev[old_id]["from"], "GitHub")
                self.assertEqual(loaded.ev[old_id]["actor"], "cursor[bot]")

    def test_hop_pass_does_not_drop_an_unmapped_merge(self):
        """The hop pass used to rewrite a stored GitHub merge back to Others, and fleet_only dropped #407."""
        import live_board
        import live_flow
        self.enterContext(mock.patch.object(uc, "SHOW_UNMAPPED", False))
        removed = uc.NODE_LC.pop("cursor[bot]", None)
        self.addCleanup(lambda: removed is not None and uc.NODE_LC.__setitem__("cursor[bot]", removed))
        col, pull = self._cursor_merge()

        class C:
            token = "t"
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, [pull], "etag", None

        with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge"}):
            uc.NODE_LC.pop("cursor[bot]", None)
            col.poll_pulls(C())
            copied = [dict(e) for e in col.ev.values()]
            live_flow.Flow({"example-org/app": col}, uc.node).apply(copied)
            kept = uc.fleet_only(copied)
            merged = next(e for e in kept if e["id"] == "example-org/app#407:merged")
            self.assertEqual(merged["from"], "GitHub")
            self.assertNotIn("Others", merged.get("hops") or [])
            counted = live_board.stats(kept)
            self.assertEqual(counted["prs_merged_24h"], 1)
            self.assertIn("example-org/app#407", counted["prs_merged_24h_ids"])

    def test_merged_actor_cursor_waits_until_the_rewalk_finishes(self):
        """A short pass must not set merged:actor, or the pulls cursor moves past #407 for good."""
        from datetime import timedelta, timezone
        self.enterContext(mock.patch.object(uc, "SHOW_UNMAPPED", False))
        removed = uc.NODE_LC.pop("cursor[bot]", None)
        self.addCleanup(lambda: removed is not None and uc.NODE_LC.__setitem__("cursor[bot]", removed))
        col, pull = self._cursor_merge()
        now = datetime.now(timezone.utc).replace(microsecond=0)
        ahead = now.strftime("%Y-%m-%dT%H:%M:%SZ")
        newer_at = (now - timedelta(minutes=5)).strftime("%Y-%m-%dT%H:%M:%SZ")
        newer = self._pull(number=500, updated_at=newer_at, created_at=newer_at, merged_at=None, state="open")
        col.st["cur"]["pulls"] = ahead
        seen = []

        class Short:
            token = "t"
            def rest(self, path, params=None, etag=None, essential=True):
                seen.append(path)
                if path == "page-2":
                    return 200, [pull], "etag2", None
                return 200, [newer], "etag", "page-2"

        orig = col.paged
        def one_page(*args, **kwargs):
            kwargs["max_pages"] = 1
            return orig(*args, **kwargs)

        with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge"}):
            uc.NODE_LC.pop("cursor[bot]", None)
            col.paged = one_page
            col.poll_pulls(Short())
            col.paged = orig
            self.assertFalse(col.st["bf"].get("merged:actor"))
            self.assertNotIn("example-org/app#407:merged", col.ev)
            self.assertEqual(col.st["cur"]["pulls"], newer_at)
            self.assertNotIn("page-2", seen)

            class Full:
                token = "t"
                def rest(self, path, params=None, etag=None, essential=True):
                    return 200, [newer, pull], "etag", None

            col.poll_pulls(Full())
            self.assertTrue(col.st["bf"].get("merged:actor"))
            self.assertEqual(col.ev["example-org/app#407:merged"]["from"], "GitHub")
            self.assertEqual(col.ev["example-org/app#407:merged"]["actor"], "cursor[bot]")

    def _cursor_merge(self):
        """#407 merged by cursor[bot], inside the open window, with the pulls cursor already past it."""
        from datetime import timedelta, timezone
        col = _collector("example-org/app")
        now = datetime.now(timezone.utc).replace(microsecond=0)
        merged_at = (now - timedelta(hours=20)).strftime("%Y-%m-%dT%H:%M:%SZ")
        updated_at = (now - timedelta(hours=18)).strftime("%Y-%m-%dT%H:%M:%SZ")
        created_at = (now - timedelta(hours=22)).strftime("%Y-%m-%dT%H:%M:%SZ")
        pull = self._pull(number=407, updated_at=updated_at, created_at=created_at, merged_at=merged_at,
                          merged_by={"login": "cursor[bot]"},
                          html_url="https://github.com/example-org/app/pull/407",
                          user={"login": "forge0x1[bot]"})
        col.st["cur"]["pulls"] = now.strftime("%Y-%m-%dT%H:%M:%SZ")
        col.st["bf"]["merged:day"] = True
        col.st["bf"]["author:seat"] = True
        return col, pull

    def _pull(self, **over):
        p = {"number": 8, "user": {"login": "forge0x1[bot]"}, "updated_at": "2026-10-14T17:00:00Z",
             "created_at": "2026-10-14T12:00:00Z", "html_url": "https://github.com/example-org/app/pull/8",
             "title": "land", "head": {"sha": "a" * 40}, "base": {"ref": "main"}, "state": "closed",
             "merged_at": "2026-10-14T16:00:00Z", "merge_commit_sha": "deadbee", "draft": False, "body": "", "labels": []}
        p.update(over)
        return p

    def test_list_payload_without_merged_by_does_not_credit_the_author(self):
        col = _collector("example-org/app")
        pulls = [self._pull()]

        class C:
            token = "t"
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, pulls, "etag", None

        with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge", "critic0x[bot]": "critic"}):
            col.poll_pulls(C())
        merged = col.ev["example-org/app#8:merged"]
        self.assertNotIn("merged_by", merged)
        self.assertEqual(merged["author"], "forge0x1[bot]")
        self.assertEqual(merged["actor"], "forge0x1[bot]")
        self.assertIn("8", col.st["need_merger"])

    def test_issue_event_stamps_merged_by_and_a_later_poll_keeps_it(self):
        col = _collector("example-org/app")
        pulls = [self._pull()]

        class C:
            token = "t"
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, pulls, "etag", None

        ev = {"id": 9, "event": "merged", "created_at": "2026-10-14T16:00:01Z", "actor": {"login": "critic0x[bot]"},
              "issue": {"number": 8, "pull_request": {}, "html_url": "https://github.com/example-org/app/pull/8"}}

        class Events:
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, [ev], "etag", None

        with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge", "critic0x[bot]": "critic"}):
            col.poll_pulls(C())
            col.poll_issue_events(Events())
            merged = col.ev["example-org/app#8:merged"]
            self.assertEqual(merged["merged_by"], "critic0x[bot]")
            self.assertEqual(merged["actor"], "critic0x[bot]")
            self.assertEqual(merged["from"], "critic")
            pulls[0] = self._pull(updated_at="2026-10-14T18:00:00Z")
            col.poll_pulls(C())
        self.assertEqual(col.ev["example-org/app#8:merged"]["merged_by"], "critic0x[bot]")

    def test_pull_api_backfill_stamps_merged_by_and_a_later_poll_keeps_it(self):
        col = _collector("example-org/app")
        pulls = [self._pull()]

        class C:
            token = "t"
            def rest(self, path, params=None, etag=None, essential=True):
                if str(path).endswith("/pulls/8"):
                    return 200, {"number": 8, "merged_by": {"login": "critic0x[bot]"}}, None, None
                return 200, pulls, "etag", None

        with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge", "critic0x[bot]": "critic"}):
            col.poll_pulls(C())
            self.assertNotIn("merged_by", col.ev["example-org/app#8:merged"])
            col.backfill_mergers(C())
            self.assertEqual(col.ev["example-org/app#8:merged"]["merged_by"], "critic0x[bot]")
            pulls[0] = self._pull(updated_at="2026-10-14T18:00:00Z")
            col.poll_pulls(C())
        self.assertEqual(col.ev["example-org/app#8:merged"]["merged_by"], "critic0x[bot]")
        col.backfill_mergers(C())
        self.assertEqual(col.st["merger_tried"].get("8"), True)

    def test_pull_fetch_writes_the_open_card(self):
        """GET /pulls/:n is a card even when the list walk never stored pr_open."""
        col = _collector("example-org/app")
        col.st["need_merger"] = {"8": 1}
        fetched = self._pull(state="open", merged_at=None, title="fetched card",
                             user={"login": "forge0x1[bot]"}, merged_by=None)

        class C:
            token = "t"
            def rest(self, path, params=None, etag=None, essential=True):
                if str(path).endswith("/pulls/8"):
                    return 200, fetched, None, None
                return 200, [], "etag", None

        with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge"}):
            col.backfill_mergers(C())
        opened = col.ev["example-org/app#8:open"]
        self.assertEqual(opened["kind"], "pr_open")
        self.assertEqual(opened["title"], "fetched card")
        self.assertEqual(opened["pr_state"], "open")
        self.assertEqual(opened["from"], "forge")
        import live_board
        when = datetime.fromisoformat(opened["t_ct"]).timestamp()
        with mock.patch.object(live_board, "CACHE", Path("/tmp/no-inbox-events-b2.json")):
            cards = [c for c in live_board.model([opened], now=when + 60)["cards"]
                     if c.get("repo") == "example-org/app" and c.get("number") == 8]
        self.assertEqual(len(cards), 1)
        self.assertEqual(cards[0]["state"], "live")

    def test_pull_get_replaces_author_merged_by_after_backfill_done(self):
        """Author != merger. A finished backfill that left the author in merged_by is corrected by GET /pulls/:n."""
        col = _collector("example-org/app")
        col.st["bf"]["merged_by"] = True
        col.ev["example-org/app#8:merged"] = {
            "id": "example-org/app#8:merged", "kind": "merged", "number": 8,
            "author": "htafolla", "actor": "htafolla", "merged_by": "htafolla", "from": "Blaze",
        }
        pulls = [self._pull(user={"login": "htafolla"})]

        class C:
            token = "t"
            def rest(self, path, params=None, etag=None, essential=True):
                if str(path).endswith("/pulls/8"):
                    return 200, {"number": 8, "merged_by": {"login": "forge0x1[bot]"},
                                 "user": {"login": "htafolla"}}, None, None
                return 200, pulls, "etag", None

        with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge", "htafolla": "Blaze"}):
            col.backfill_mergers(C())
            merged = col.ev["example-org/app#8:merged"]
            self.assertEqual(merged["merged_by"], "forge0x1[bot]")
            self.assertEqual(merged["author"], "htafolla")
            self.assertEqual(merged["actor"], "forge0x1[bot]")
            self.assertNotEqual(merged["merged_by"], merged["author"])
            pulls[0] = self._pull(user={"login": "htafolla"}, updated_at="2026-10-14T18:00:00Z")
            col.poll_pulls(C())
        self.assertEqual(col.ev["example-org/app#8:merged"]["merged_by"], "forge0x1[bot]")
        self.assertNotEqual(col.ev["example-org/app#8:merged"]["merged_by"], "htafolla")

    def test_null_user_does_not_drop_later_open_pulls(self):
        """A pull with user null must not abort the page, or the next open PR never becomes a card."""
        col = _collector("example-org/app")
        ghost = self._pull(number=3, user=None, updated_at="2026-10-14T18:00:00Z", state="open",
                           merged_at=None, title="ghost", html_url="https://github.com/example-org/app/pull/3")
        kept = self._pull(number=4, user={"login": "forge0x1[bot]"}, updated_at="2026-10-14T17:00:00Z",
                          state="open", merged_at=None, title="kept card",
                          html_url="https://github.com/example-org/app/pull/4")

        class C:
            token = "t"
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, [ghost, kept], "etag", None

        with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge"}):
            col.poll_pulls(C())
        self.assertIn("example-org/app#3:open", col.ev)
        self.assertEqual(col.ev["example-org/app#3:open"]["from"], "GitHub")
        self.assertNotEqual(col.ev["example-org/app#3:open"]["from"], "Others")
        kept_ev = col.ev["example-org/app#4:open"]
        self.assertEqual(kept_ev["kind"], "pr_open")
        self.assertEqual(kept_ev["from"], "forge")
        self.assertEqual(kept_ev["title"], "kept card")
        self.assertEqual(kept_ev["pr_state"], "open")

    def test_head_change_emits_pr_commit(self):
        col = _collector("example-org/app")
        first = "a" * 40
        second = "b" * 40
        pulls = [self._pull(merged_at=None, state="open", head={"sha": first})]

        class C:
            token = "t"
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, pulls, "etag", None

        with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge"}):
            col.poll_pulls(C())
            self.assertFalse([e for e in col.ev.values() if e["kind"] == "pr_commit"])
            pulls[0] = self._pull(merged_at=None, state="open", head={"sha": second}, updated_at="2026-10-14T18:00:00Z", title="land")
            col.poll_pulls(C())
        hit = col.ev[f"example-org/app#8:commit:{second}"]
        self.assertEqual(hit["kind"], "pr_commit")
        self.assertEqual(hit["sha"], second)

    def test_pull_open_records_the_head_ref(self):
        col = _collector("acme/app")
        sha = "b" * 40
        ref = "cursor/hold"
        pulls = [self._pull(number=9, merged_at=None, state="open", head={"sha": sha, "ref": ref},
                            html_url="https://github.com/acme/app/pull/9", title="held")]

        class C:
            token = "t"
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, pulls, "etag", None

        with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge"}):
            col.commit_event("a" * 40, "2026-10-20T16:00:00Z", "on main", "forge0x1[bot]", "main")
            col.poll_pulls(C())
        opened = col.ev["acme/app#9:open"]
        self.assertEqual(opened["kind"], "pr_open")
        self.assertEqual(opened["sha"], sha)
        self.assertEqual(opened["base"], "main")
        self.assertEqual(opened["head_ref"], ref)
        self.assertNotIn("branches", opened)
        commit = col.ev["acme/app:commit:" + ("a" * 40)]
        self.assertEqual(commit["branches"], ["main"])

    def test_copied_fixture_matches_collector_output(self):
        """house/live/tests/fixtures/collector-held-pr.json is RepoCollector output, not a hand-built event."""
        copied = json.loads((HERE / "fixtures" / "collector-held-pr.json").read_text())
        fresh = {}
        stamp = {"updated_at": "2026-10-20T16:06:00Z", "created_at": "2026-10-20T16:06:00Z",
                 "merged_at": None, "state": "open", "title": "held", "draft": False, "body": "", "labels": []}
        for name, repo, pulls in (
            ("one", "acme/app", [self._pull(number=9, html_url="https://github.com/acme/app/pull/9",
                                            head={"sha": "b" * 40, "ref": "cursor/hold"}, **stamp)]),
            ("two", "acme/app", [
                self._pull(number=9, html_url="https://github.com/acme/app/pull/9",
                           head={"sha": "b" * 40, "ref": "cursor/hold"}, **stamp),
                self._pull(number=10, html_url="https://github.com/acme/app/pull/10",
                           head={"sha": "c" * 40, "ref": "cursor/other"}, **stamp),
            ]),
            ("xray", "0xRayAI/xray", [self._pull(number=471, html_url="https://github.com/0xRayAI/xray/pull/471",
                                                 head={"sha": "b" * 40, "ref": "cursor/card-required"}, **stamp)]),
        ):
            col = _collector(repo)
            class C:
                token = "t"
                def rest(self, path, params=None, etag=None, essential=True):
                    return 200, pulls, "etag", None
            with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge"}):
                col.commit_event("a" * 40, "2026-10-20T16:00:00Z", "on main", "forge0x1[bot]", "main")
                for pull in pulls:
                    col.pr_commit_event(pull["number"], pull["head"]["sha"], "2026-10-20T16:05:00Z",
                                        pull.get("title") or "head", "forge0x1[bot]")
                col.poll_pulls(C())
            fresh[name] = list(col.ev.values())
            for event in fresh[name]:
                if event.get("kind") == "pr_commit":
                    self.assertNotIn("branch", event)
                    self.assertNotIn("branches", event)
                    self.assertIn("sha", event)
                    self.assertIn("number", event)
                if event.get("kind") == "pr_open":
                    self.assertEqual(event.get("base"), "main")
                    self.assertEqual(event.get("sha"), next(p["head"]["sha"] for p in pulls if p["number"] == event["number"]))
        self.assertEqual(fresh, {key: copied[key] for key in ("one", "two", "xray")})

    def test_workflow_run_emits_ci_fail_with_the_pr_number(self):
        col = _collector()
        run = {"id": 9, "name": "ci", "head_branch": "feat", "status": "completed", "conclusion": "failure",
               "html_url": "https://github.com/acme/app/actions/runs/9", "created_at": "2026-10-14T12:00:00Z",
               "updated_at": "2026-10-14T12:05:00Z", "event": "pull_request", "head_sha": "a" * 40,
               "run_number": 1, "actor": {"login": "github-actions[bot]"}, "pull_requests": [{"number": 42}]}

        class C:
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, {"workflow_runs": [run]}, "etag", None

        col.poll_runs(C())
        ci = [e for e in col.ev.values() if e["kind"] == "ci_fail"]
        self.assertEqual(len(ci), 1)
        self.assertEqual(ci[0]["number"], 42)
        self.assertEqual(ci[0]["conclusion"], "failure")
        run["conclusion"] = "success"
        run["id"] = 10
        col.poll_runs(C())
        self.assertTrue(any(e["kind"] == "ci_pass" and e["number"] == 42 for e in col.ev.values()))

    def test_push_event_on_a_branch_with_no_pr_is_seen(self):
        col = _collector()
        col.st["prs"]["3"] = {"head": "b" * 40, "author": "forge0x1[bot]"}
        bare = {"id": "11", "type": "PushEvent", "created_at": "2026-10-14T15:00:00Z", "actor": {"login": "forge0x1[bot]"},
                "payload": {"ref": "refs/heads/feat", "head": "c" * 40, "commits": [{"sha": "c" * 40, "message": "wip"}]}}
        on_pr = {"id": "12", "type": "PushEvent", "created_at": "2026-10-14T15:01:00Z", "actor": {"login": "forge0x1[bot]"},
                 "payload": {"ref": "refs/heads/pr", "head": "b" * 40, "commits": [{"sha": "b" * 40, "message": "on pr"}]}}

        class C:
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, [bare, on_pr], "etag", None

        with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge"}):
            col.poll_pushes(C())
        pushes = [e for e in col.ev.values() if e["kind"] == "push"]
        self.assertEqual(len(pushes), 1)
        self.assertEqual(pushes[0]["sha"], "c" * 40)
        self.assertEqual(pushes[0]["branch"], "feat")

    def test_review_request_and_comment_mark_a_review_reread(self):
        col = _collector()
        ev = {"id": 5, "event": "review_requested", "created_at": "2026-10-14T12:00:00Z",
              "actor": {"login": "forge0x1[bot]"},
              "issue": {"number": 9, "pull_request": {}, "html_url": "https://github.com/acme/app/pull/9"},
              "requested_reviewer": {"login": "critic0x[bot]"}}

        class Events:
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, [ev], "etag", None

        col.poll_issue_events(Events())
        self.assertIn("9", col.st["enrich"])
        col.st["enrich"].pop("9", None)
        cm = {"id": 3, "created_at": "2026-10-14T12:10:00Z", "updated_at": "2026-10-14T12:10:00Z",
              "html_url": "https://github.com/acme/app/pull/9#issuecomment-3",
              "issue_url": "https://api.github.com/repos/acme/app/issues/9",
              "user": {"login": "forge0x1[bot]"}, "body": "looks fine"}

        class Comments:
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, [cm], "etag", None

        col.st["bf"]["comments:critic3"] = True
        col.st["prs"]["9"] = {"author": "forge0x1[bot]"}
        col.poll_comments(Comments())
        self.assertIn("9", col.st["enrich"])

    def test_start_after_comment_lands_on_the_event(self):
        self.assertEqual(uc.comment_start_after("Start after: 2026-10-18T08:00-05:00\n"), "2026-10-18T08:00-05:00")
        self.assertIsNone(uc.comment_start_after("Start after: tomorrow"))
        self.assertIsNone(uc.comment_start_after("note\nStart after: 2026-10-18T08:00-05:00"))
        col = _collector()
        cm = {"id": 8, "created_at": "2026-10-14T12:10:00Z", "updated_at": "2026-10-14T12:10:00Z",
              "html_url": "https://github.com/acme/app/pull/9#issuecomment-8",
              "issue_url": "https://api.github.com/repos/acme/app/issues/9",
              "user": {"login": "forge0x1[bot]"}, "body": "Start after: 2026-10-18T08:00-05:00\nthanks"}

        class C:
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, [cm], "etag", None

        col.st["bf"]["comments:critic3"] = True
        col.st["prs"]["9"] = {"author": "forge0x1[bot]"}
        with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge"}):
            col.poll_comments(C())
        ev = next(e for e in col.ev.values() if e.get("kind") == "pr_comment")
        self.assertEqual(ev.get("start_after"), "2026-10-18T08:00-05:00")


class CardRewalk(unittest.TestCase):
    def test_old_issue_and_pull_are_cards(self):
        from zoneinfo import ZoneInfo
        ff = type("FF", (), {"CT": ZoneInfo("America/Chicago")})
        old_issue = {"number": 561, "title": "old issue", "state": "closed", "created_at": "2026-09-01T00:00:00Z",
                     "updated_at": "2026-09-02T00:00:00Z", "html_url": "https://github.com/acme/app/issues/561",
                     "user": {"login": "forge0x1[bot]"}, "body": "", "labels": [], "closed_at": "2026-09-03T00:00:00Z"}
        old_pull = {"number": 562, "title": "old pull", "state": "closed", "created_at": "2026-09-01T00:00:00Z",
                    "updated_at": "2026-09-02T00:00:00Z", "html_url": "https://github.com/acme/app/pull/562",
                    "user": {"login": "forge0x1[bot]"}, "body": "", "labels": [], "draft": False,
                    "head": {"sha": "a" * 40, "ref": "old"}, "base": {"ref": "main"}, "merged_at": None, "closed_at": "2026-09-03T00:00:00Z"}

        class Rows:
            token = "t"
            def __init__(self, rows):
                self.rows = rows
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, self.rows, "e1", None

        with tempfile.TemporaryDirectory() as d:
            col = uc.RepoCollector("acme/app", Path(d), ff, lambda *a: None)
            col.st["cur"]["issues"] = "2026-10-20T00:00:00Z"
            col.st["cur"]["pulls"] = "2026-10-20T00:00:00Z"
            with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge"}):
                col.poll_issues(Rows([old_issue]))
                col.poll_pulls(Rows([old_pull]))
            self.assertIn("acme/app!561:open", col.ev)
            self.assertIn("acme/app#562:open", col.ev)
            self.assertEqual(col.ev["acme/app!561:open"]["kind"], "issue_open")
            self.assertEqual(col.ev["acme/app#562:open"]["kind"], "pr_open")
            self.assertTrue(col.st["bf"].get("cards:issues"))
            self.assertTrue(col.st["bf"].get("cards:pulls"))
            self.assertEqual(len([e for e in col.ev if e.endswith(":open")]), 2)


class OpenCards(unittest.TestCase):
    """An author outside the fleet is still a card. The backfill runs once."""

    def _client(self, rows, one=None):
        class C:
            token = "t"
            def __init__(self):
                self.gets = []
            def rest(self, path, params=None, etag=None, essential=True):
                self.gets.append(str(path))
                if str(path).endswith("/issues/162"):
                    return 200, one, None, None
                return 200, rows, None, None
        return C()

    def test_outside_author_keeps_the_open_card(self):
        col = _collector("acme/app")
        issue = {"number": 162, "title": "outside", "state": "open", "created_at": "2026-09-30T00:00:00Z",
                 "updated_at": "2026-09-30T00:00:00Z", "html_url": "https://github.com/acme/app/issues/162",
                 "user": {"login": "ExternalUser"}, "body": "", "labels": []}

        class Rows:
            token = "t"
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, [issue], "e1", None

        with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge"}):
            col.poll_issues(Rows())
        ev = col.ev["acme/app!162:open"]
        self.assertEqual(ev["kind"], "issue_open")
        self.assertEqual(ev["from"], "GitHub")
        self.assertEqual(ev["actor"], "ExternalUser")
        self.assertEqual(ev["pr_state"], "open")
        self.assertNotEqual(ev["from"], "Others")

    def test_backfill_fetches_only_a_missing_number_and_once(self):
        col = _collector("acme/app")
        col.ev["acme/app!7:open"] = {"id": "acme/app!7:open", "kind": "issue_open", "from": "forge"}
        one = {"number": 162, "title": "missing", "state": "open", "created_at": "2026-09-30T00:00:00Z",
               "html_url": "https://github.com/acme/app/issues/162", "user": {"login": "ExternalUser"},
               "body": "", "labels": []}
        client = self._client([{"number": 7}, {"number": 162}], one)
        with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge"}):
            col.backfill_open_cards(client)
        self.assertEqual(col.ev["acme/app!162:open"]["from"], "GitHub")
        self.assertEqual(col.ev["acme/app!162:open"]["pr_state"], "open")
        self.assertTrue(any(path.endswith("/issues/162") for path in client.gets))
        self.assertFalse(any(path.endswith("/issues/7") for path in client.gets))
        self.assertFalse(col.st["bf"].get("cards:missing"))
        before = len(client.gets)
        col.backfill_open_cards(client)
        again = client.gets[before:]
        self.assertTrue(again)
        self.assertFalse(any(path.endswith("/issues/162") for path in again))
        self.assertFalse(any(path.endswith("/issues/7") for path in again))

    def test_rate_low_does_not_set_the_missing_flag(self):
        col = _collector("acme/app")

        class C:
            token = "t"
            def rest(self, path, params=None, etag=None, essential=True):
                if str(path).endswith("/issues/9"):
                    raise uc.RateLow("low")
                return 200, [{"number": 9}], None, None

        col.backfill_open_cards(C())
        self.assertFalse(col.st["bf"].get("cards:missing"))
        self.assertNotIn("acme/app!9:open", col.ev)

    def test_backfill_fetches_a_number_that_opens_later(self):
        col = _collector("acme/app")
        col.st["bf"]["cards:missing"] = True
        one = {"number": 200, "title": "later", "state": "open", "created_at": "2026-10-30T00:00:00Z",
               "html_url": "https://github.com/acme/app/issues/200", "user": {"login": "forge0x1[bot]"},
               "body": "", "labels": []}

        class C:
            token = "t"
            def __init__(self):
                self.gets = []
            def rest(self, path, params=None, etag=None, essential=True):
                self.gets.append(str(path))
                if str(path).endswith("/issues/200"):
                    return 200, one, None, None
                return 200, [{"number": 200}], None, None

        with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge"}):
            col.backfill_open_cards(C())
        self.assertIn("acme/app!200:open", col.ev)
        self.assertFalse(col.st["bf"].get("cards:missing"))

    def test_packet_comment_stores_fields_not_the_body(self):
        col = _collector()
        body = "secret prose\n## Packet\n- goal: seat it\n- next owner: Arch1\n- raci: R=Arch1 A=Blaze\n"
        cm = {"id": 11, "created_at": "2026-10-30T12:00:00Z", "updated_at": "2026-10-30T12:00:00Z",
              "html_url": "https://github.com/acme/app/issues/9#issuecomment-11",
              "issue_url": "https://api.github.com/repos/acme/app/issues/9",
              "user": {"login": "forge0x1[bot]"}, "body": body}

        class C:
            def rest(self, path, params=None, etag=None, essential=True):
                return 200, [cm], "etag", None

        col.st["bf"]["comments:critic3"] = True
        col.st.setdefault("issues", {})["9"] = "forge0x1[bot]"
        with mock.patch.dict(uc.NODE_LC, {"forge0x1[bot]": "forge"}):
            col.poll_comments(C())
        ev = next(e for e in col.ev.values() if e.get("kind") == "issue_comment")
        self.assertEqual(ev.get("packet"), {"goal": "seat it", "next owner": "Arch1", "raci": "R=Arch1 A=Blaze"})
        self.assertNotIn("secret", json.dumps(ev))
