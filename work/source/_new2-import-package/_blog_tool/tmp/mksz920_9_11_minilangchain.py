# -*- coding: utf-8 -*-
"""Mini LangChain: PromptTemplate / FewShot / Chain / OutputParser (stdlib 3.7).

Reproduces the lesson's four LangChain building blocks with plain Python:
- PromptTemplate.format            : variable substitution in prompt text
- FewShotPromptTemplate.format     : prefix + formatted examples + suffix
- Chain (prompt | llm | parser)    : pipe steps, each step's output feeds the next
- OutputParser                     : format instructions + structured parsing
The LLM is a STUB with scripted responses that mimic the lesson's outputs
(declared) - a real run needs the Ollama qwen2:72b environment.
"""


class PromptTemplate(object):
    def __init__(self, input_variables, template, partial_variables=None):
        self.input_variables = input_variables
        self.template = template
        self.partial_variables = partial_variables or {}

    def format(self, **kwargs):
        values = dict(self.partial_variables)
        values.update(kwargs)
        return self.template.format(**values)


class FewShotPromptTemplate(object):
    def __init__(self, examples, example_prompt, prefix, suffix,
                 input_variables, example_separator=u"\n\n"):
        self.examples = examples
        self.example_prompt = example_prompt
        self.prefix = prefix
        self.suffix = suffix
        self.input_variables = input_variables
        self.example_separator = example_separator

    def format(self, **kwargs):
        parts = [self.prefix]
        shots = [self.example_prompt.format(**ex) for ex in self.examples]
        parts.append(self.example_separator.join(shots))
        parts.append(self.suffix.format(**kwargs))
        return u"\n\n".join(p for p in parts if p)


class CommaSeparatedListParser(object):
    @staticmethod
    def get_format_instructions():
        return (u"Your response should be a list of comma separated values, "
                u"eg: 'foo, bar, baz' or 'foo,bar,baz'")

    def parse(self, text):
        return [x.strip() for x in text.split(u",") if x.strip()]


class FakeLLM(object):
    """STUB LLM: returns scripted responses keyed by prompt content."""

    def __init__(self, scripted):
        self.scripted = scripted

    def __call__(self, prompt):
        for marker, response in self.scripted:
            if marker in prompt:
                return response
        return u"[stub] no scripted response"


class Step(object):
    """A pipeline step: wraps a callable so steps can be joined with |."""

    def __init__(self, fn, name):
        self.fn = fn
        self.name = name

    def __or__(self, other):
        return Chain([self, other])

    def __ror__(self, other):
        return Chain([other, self])

    def run(self, value):
        return self.fn(value)


class Chain(object):
    def __init__(self, steps):
        self.steps = steps

    def __or__(self, other):
        return Chain(self.steps + [other])

    def invoke(self, value):
        for step in self.steps:
            fn = step.fn if isinstance(step, Step) else step
            value = fn(value)
        return value


if __name__ == u"__main__":
    print("=== 1. PromptTemplate: tweet with word count ===")
    tpl = PromptTemplate(
        input_variables=[u"our_text", u"wordsCount"],
        template=u"\u4f60\u80fd\u4e3a\u4e0a\u8ff0\u5185\u5bb9\u521b\u5efa\u4e00\u4e2a\u5305\u542b {wordsCount} \u4e2a\u8bcd\u7684\u63a8\u6587\u5417\uff1f\n\u5185\u5bb9\uff1a{our_text}")
    tweet_llm = FakeLLM([(u"3 \u4e2a\u8bcd", u"Wanderlust. Six countries. Counting up.")])
    chain1 = Step(lambda d: tpl.format(**d), u"prompt") | Step(tweet_llm, u"llm")
    assembled = tpl.format(**{u"our_text": u"\u6211\u559c\u6b22\u65c5\u884c\uff0c\u6211\u5df2\u7ecf\u53bb\u8fc76\u4e2a\u56fd\u5bb6\u3002", u"wordsCount": u"3"})
    print("  assembled prompt: {}".format(assembled.replace(u"\n", u" / ")))
    out = chain1.invoke({u"our_text": u"\u6211\u559c\u6b22\u65c5\u884c\uff0c\u6211\u5df2\u7ecf\u53bb\u8fc76\u4e2a\u56fd\u5bb6\u3002", u"wordsCount": u"3"})
    print("  answer -> {}".format(out))

    print("=== 2. FewShotPromptTemplate: 5-year-old persona ===")
    examples = [
        {u"query": u"\u4ec0\u4e48\u662f\u624b\u673a\uff1f", u"answer": u"\u624b\u673a\u662f\u4e00\u79cd\u795e\u5947\u7684\u8bbe\u5907\uff0c\u53ef\u4ee5\u548c\u8fdc\u65b9\u7684\u5c0f\u4f19\u4f34\u8bf4\u8bdd\u3002"},
        {u"query": u"\u4f60\u7684\u68a6\u60f3\u662f\u4ec0\u4e48\uff1f", u"answer": u"\u6211\u7684\u68a6\u60f3\u5c31\u50cf\u591a\u5f69\u7684\u5192\u9669\u3002"},
    ]
    example_prompt = PromptTemplate(
        input_variables=[u"query", u"answer"],
        template=u"Question: {query}\nResponse: {answer}")
    fewshot = FewShotPromptTemplate(
        examples=examples, example_prompt=example_prompt,
        prefix=u"\u4f60\u662f\u4e00\u4e2a5\u5c81\u7684\u5c0f\u5973\u5b69\uff0c\u975e\u5e38\u6709\u8da3\u3001\u987d\u76ae\u4e14\u53ef\u7231\uff1a",
        suffix=u"Question: {userInput}\nResponse:",
        input_variables=[u"userInput"], example_separator=u"\n\n")
    child_llm = FakeLLM([(u"\u623f\u5b50", u"\u623f\u5b50\u662f\u4e00\u4e2a\u5927\u5927\u7684\u73a9\u5177\u76d2\uff0c\u5b83\u4fdd\u62a4\u6211\u4eec\u514d\u53d7\u98ce\u96e8\u4fb5\u88ad\u3002")])
    prompt2 = fewshot.format(userInput=u"\u623f\u5b50\u662f\u4ec0\u4e48")
    print("  assembled prompt ({} chars):".format(len(prompt2)))
    for line in prompt2.splitlines():
        print("    | " + line)
    print("  answer -> {}".format(child_llm(prompt2)))

    print("=== 3. OutputParser: comma-separated list ===")
    parser = CommaSeparatedListParser()
    tpl3 = PromptTemplate(
        input_variables=[u"query"],
        template=u"Provide 5 examples of {query}.\n{format_instructions}",
        partial_variables={u"format_instructions": parser.get_format_instructions()})
    list_llm = FakeLLM([(u"Provide 5 examples", u"\u5ba2\u5385, \u5367\u5ba4, \u53a8\u623f, \u536b\u751f\u95f4, \u9633\u53f0")])
    chain3 = Step(lambda d: tpl3.format(**d), u"prompt") | Step(list_llm, u"llm") | Step(parser.parse, u"parser")
    result = chain3.invoke({u"query": u"\u623f\u95f4\u79cd\u7c7b"})
    print("  parsed type = {} -> {}".format(type(result).__name__, result))
