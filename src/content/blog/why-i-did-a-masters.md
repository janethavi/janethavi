---
title: Why I did a Master's
excerpt: Why I spent my weekends earning an MSc in Big Data Analytics while working full-time as an SRE, what I researched, and whether it was worth it.
category: GENERAL
date: 12/4/2026
isoDate: "2026-12-04"
readTime: 6 min read
cover: /images/blog/why-i-did-a-masters/cover.webp
coverAlt: Janeth Fernando in graduation cap and gown holding the MSc scroll from IIT and Robert Gordon University
coverFit: contain
order: 1
---

In 2026, I graduated with an **MSc in Big Data Analytics** from the Informatics Institute of Technology (IIT), awarded by **Robert Gordon University, UK**. I studied part-time and online, every weekend, while working full-time as a Site Reliability Engineer.

People keep asking me the same question: *why?* So here's the honest answer.

## Why a master's, and why then?

I started the programme in January 2025, just as the AI hype was taking off. I knew a little about AI, and there was no shortage of YouTube tutorials promising to teach it in an afternoon. But quick tutorials give you quick knowledge. I wanted to understand it properly, and I wanted an academic qualification to stand behind what I know.

There was another reason too. I've always enjoyed teaching what I learn, and making my own YouTube videos showed me how much. Lecturing is something I'd love to do one day, maybe after I retire from the industry. Many universities look for strong academic qualifications when they hire lecturers, and a master's is the foundation for that.

And there was one more reason, the most personal one: it was my mother's dream to see me earn a master's degree. That dream kept me going on the weekends when I didn't feel like opening my laptop.

## Why big data, and not a pure AI course?

Because every AI model needs data. Before a model can learn anything, someone has to collect, store, clean and process huge amounts of it. I wanted to understand that foundation first. AI tools change every few months, but the need for good data isn't going anywhere.

The programme covered Advanced Databases, Big Data Programming, Cloud Computing, Data Mining, Data Warehousing, Text Analytics and Research Methods, and finished with a research project.

## My research: teaching AI to fix Kubernetes

For my final project, I picked a problem I deal with every day as an SRE.

When something breaks in a Kubernetes cluster, an engineer gets paged, sometimes in the middle of the night. They dig through events, logs and metrics to work out what went wrong, and often it's the same kind of failure they've fixed many times before. Kubernetes can restart a crashing app on its own, but it doesn't understand *why* the app crashed.

So I built the **Kubernetes Workload Healer**, an AI agent that acts as a first responder. It watches the cluster, and when something goes wrong it works through a loop: **observe, reason, act**. It uses **RAG (retrieval-augmented generation)** to look up runbooks and its own past incidents, sorts the problem into one of six fault types, and takes the safe fixes itself, such as restarting a workload, scaling it up, or opening a pull request to fix a configuration. If the problem is risky or it isn't confident, it hands over to a human, along with everything it has found so far.

I also added a chat assistant where you can ask *"why did you do that?"* It answers from the records of what the agent actually did, so it can't make up a convincing story after the fact.

## The most interesting finding: why RAG matters

An AI model on its own knows a lot about Kubernetes in general, but nothing about *your* system: how your services are built, how they depend on each other, or how your team usually fixes them. Without that context, it's guessing.

That's why the healer uses RAG. Before it decides on a fix, it looks up the relevant runbooks and its own past incidents, so it reasons with knowledge of the actual architecture, the same way an experienced SRE would.

The difference was clear. With the runbooks, the model picked the right fix **79.5%** of the time. Without them, it managed only **56.4%**. Same model, same incidents; the only thing that changed was what it knew about the system.

There was a twist, though. Knowing the right fix isn't the same as doing it. The small, locally hosted models often *described* the correct action but then didn't actually carry it out. I called this the **"say-do gap."** One extra prompt asking the model to go ahead raised the rate of correct fixes actually carried out from **2.6% to 76.9%**.

My conclusion: to make good decisions about production incidents, AI needs to know your architecture, and RAG over runbooks is how you give it that knowledge. After that, the remaining challenge is making sure it reliably *acts* on those decisions.

## So, was it worth it?

Honestly? Not in the way most people expect.

If you're doing a master's to climb the ladder faster in your current role, I can't promise that. As an SRE, my growth still comes mostly from what I deliver at work. The degree doesn't change my role or my promotion path.

But I didn't do it for the role I have now. I did it for the options it gives me.

Data is one of the most important things in the world right now. AI models run on it, and nearly every business decision depends on it. I wanted a solid, academic understanding of that world, so that if I ever want to move into AI or data, I'm not starting from zero. This degree is my backup plan: a door I've already opened, in case I decide to walk through it.

So yes, it was worth it. Not for the next promotion, but for what comes after.

**My advice:** know *why* you're doing it before you start. If you only want a promotion in your current path, experience and certifications may get you there faster and cheaper. If you want to keep a door open to a different field, or go deeper into something that matters to you, a master's can absolutely be worth giving up your weekends.

## Thank you

<img src="/images/blog/why-i-did-a-masters/graduation-family.webp" alt="At my 2026 graduation with my wife, father and mother" class="my-8 w-full rounded-xl" loading="lazy" />

None of this happened alone.

To **my mother**: this was your dream before it was mine. This degree is as much yours as it is mine.

To **my wife**: thank you for your patience through every weekend and late night this degree took from us.

To **Choreo Labs** (formerly WSO2): thank you for partially funding my MSc, and to my colleagues, whose everyday conversations about Kubernetes and SRE shaped the problem my research set out to solve.

And to my supervisor, **Mr. Sandun Amarathunga**, thank you for the guidance that shaped this research.
