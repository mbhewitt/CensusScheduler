"""python test_list_optins.py: list_optins.sync against a fake Google and app."""
from types import SimpleNamespace

import list_optins


class Google:
    def __init__(self, members, answers=None):
        self.members, self.answers, self.calls = dict(members), answers or {}, []

    @staticmethod
    def reply(status, body=None):
        def raise_for_status():
            assert status < 400, status

        return SimpleNamespace(
            ok=status < 400, status_code=status, json=lambda: body or {},
            raise_for_status=raise_for_status,
        )

    def get(self, url, params):
        if url.endswith("groups:lookup"):
            return self.reply(200, {"name": "groups/g"})
        # two pages, so paging is covered
        names = sorted(self.members)
        page = names[:1] if not params["pageToken"] else names[1:]
        return self.reply(200, {
            "memberships": [
                {"name": f"m/{e}", "preferredMemberKey": {"id": e},
                 "roles": [{"name": role} for role in self.members[e]]}
                for e in page
            ],
            "nextPageToken": "" if params["pageToken"] else "2",
        })

    def post(self, _url, json):
        address = json["preferredMemberKey"]["id"]
        self.calls.append(("add", address))
        return self.reply(self.answers.get(address, 200))

    def delete(self, url):
        address = url.split("/m/")[1]
        self.calls.append(("remove", address))
        return self.reply(self.answers.get(address, 200))


def run(google, plan, live=True):
    sent = []

    def app(_path, body):
        sent.append(body)
        return {"seen": 0, **plan}

    list_optins.sync(google, "datanerds", "list@example.org", live, app)
    return sent


START = {"boss@x.org": ["MEMBER", "OWNER"], "old@x.org": ["MEMBER"], "stay@x.org": ["MEMBER"]}

# adds and removes, then reports what the list looks like now
g = Google(START)
first, last = run(g, {"add": ["new@x.org"], "remove": ["old@x.org"]})
assert sorted(first["members"]) == sorted(START) and first["dryRun"] is False
assert g.calls == [("add", "new@x.org"), ("remove", "old@x.org")]
assert sorted(last["members"]) == ["boss@x.org", "new@x.org", "stay@x.org"]
assert last["refused"] == []

# a manager is never taken off; an address Google refuses is reported;
# a busy Google is neither done nor refused, so the next run tries again
g = Google(START, {"bad@x.org": 403, "busy@x.org": 429, "stay@x.org": 503, "twice@x.org": 409})
_, last = run(g, {
    "add": ["bad@x.org", "busy@x.org", "twice@x.org"], "remove": ["boss@x.org", "stay@x.org"],
})
assert ("remove", "boss@x.org") not in g.calls
assert last["refused"] == ["bad@x.org", "boss@x.org"]
assert sorted(last["members"]) == ["boss@x.org", "old@x.org", "stay@x.org", "twice@x.org"]

# a dry run changes nothing and says so to the app
g = Google(START)
sent = run(g, {"add": ["new@x.org"], "remove": ["old@x.org"]}, live=False)
assert g.calls == [] and [b["dryRun"] for b in sent] == [True]

print("list_optins: ok")
