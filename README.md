# FWCI for PubMed, by Frontier

A free browser add-on that shows each paper's **field-weighted citation impact (FWCI)**, **citation percentile** and **citations** on PubMed, and sorts a page of results by FWCI. For Firefox 140 and later.

![PubMed results sorted by FWCI, with a line of figures under each paper](docs/results.png)

## What it shows

- **In search results, similar articles and "cited by" lists:** one line under each paper, for example `FWCI 3.21 · Top 10% · 214 citations`. Retracted papers are marked.
- **Sort this page by FWCI**, and back to PubMed's order, with one button.
- **On a paper's own page:** a Citation impact box with the same figures in words, how many of the citing papers share no author with it, and links to a fuller check, citation alerts and its authors' records on [Frontier](https://frontierresearch.co/check).

FWCI is a paper's citations against those expected for papers of the same field, type and year. 1.00 is what is expected, 2.00 is twice that. A raw count cannot tell a well cited mathematics paper from an ordinary oncology one; this can.

## What it reads and what it sends

- It runs on pubmed.ncbi.nlm.nih.gov only, and its one permission is to keep what it read in your browser's own storage.
- It sends the PubMed IDs of the papers on the page to [OpenAlex](https://openalex.org), a nonprofit index of research, with no cookie and no address of the page. Search words, names and accounts are never sent.
- Frontier gets nothing. A page of ours opens only when you click its link.
- Figures are kept for 30 days, so a paper is asked for once a month at most. OpenAlex gives each network a free daily allowance.

These figures are OpenAlex's. Scopus and SciVal calculate an FWCI from their own index, so theirs differ. OpenAlex calculates none for some document types and very new papers.

This add-on is not made or endorsed by the National Library of Medicine, which runs PubMed.

## Build and test

```sh
sh build.sh               # dist/pubmed-fwci.zip, from addon/ as it is: no bundler, no minified code
node --test test/*.mjs
```

## 中文

在 PubMed 的检索结果和论文页面上直接显示每篇论文的 **FWCI（领域加权引用影响力）**、**引用百分位** 和 **被引次数**，标出已撤稿论文，并可一键按 FWCI 排列本页。界面随浏览器语言显示中文或英文。

数据来自非营利科研索引 OpenAlex，发送的只有页面上论文的 PubMed ID；检索词和账号信息不会发送，Frontier 不会收到任何信息。

MIT licence. Questions and wrong figures: please open an issue with the PubMed ID.
