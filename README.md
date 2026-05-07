# 使用说明
代码大部分由AI生成，但对齐了[APOCNL](https://github.com/Douqiner/APOCNL)中的输出接口，可以将语法树和依赖图、循环结构树进行可视化。

使用APOCNL自动并行化一个程序后，在目录`./parse`下会生成`AST.json`和`dependence.json`文件，然后`npm run dev`运行本网页，打开网页，语法树可视化中可以上传`AST.json`，依赖图可视化中可以上传`dependence.json`。

![语法树](./refPic/1.png)

![依赖图](./refPic/2.png)