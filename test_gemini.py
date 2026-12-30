from app import client

def test(name, call):
    print(name, flush=True)
    try:
        print("  OK:", str(call())[:80])
    except Exception as error:
        print("  FAILED:", type(error).__name__, str(error)[:200])

test("1. Connection and key", lambda: next(iter(client.models.list())).name)
for model in ("gemini-3.8-flash", "gemini-3.5-flash-lite"):
    test("2. generate_content " + model,
         lambda: client.models.generate_content(model=model, contents="What is 2+2?").text)
    test("3. interactions " + model,
         lambda: client.interactions.create(model=model, input="What is 2+2?").output_text)