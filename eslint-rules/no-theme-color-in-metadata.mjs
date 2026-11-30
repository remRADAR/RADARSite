function isIdentifier(node, name) {
  return node?.type === "Identifier" && node.name === name;
}

function isViewportProperty(node) {
  return (
    node?.type === "Property" &&
    !node.computed &&
    ((node.key.type === "Identifier" && node.key.name === "viewport") ||
      (node.key.type === "Literal" && node.key.value === "viewport"))
  );
}

function isThemeColorProperty(node) {
  return (
    node?.type === "Property" &&
    !node.computed &&
    ((node.key.type === "Identifier" && node.key.name === "themeColor") ||
      (node.key.type === "Literal" && node.key.value === "themeColor"))
  );
}

function hasMetadataAncestor(ancestors) {
  return ancestors.some((ancestor) => {
    if (ancestor.type === "VariableDeclarator") {
      return isIdentifier(ancestor.id, "metadata") || isIdentifier(ancestor.id, "generateMetadata");
    }
    if (ancestor.type === "FunctionDeclaration" || ancestor.type === "FunctionExpression") {
      return isIdentifier(ancestor.id, "generateMetadata");
    }
    if (ancestor.type === "ArrowFunctionExpression") {
      return false;
    }
    return false;
  });
}

const rule = {
  meta: {
    type: "problem",
    docs: {
      description: "Require Next.js themeColor to live in a viewport export, not metadata",
    },
    schema: [],
    messages: {
      moveThemeColor: "Move themeColor from metadata or generateMetadata into a viewport export.",
    },
  },
  create(context) {
    return {
      Property(node) {
        if (!isThemeColorProperty(node)) return;
        const ancestors = context.sourceCode.getAncestors(node);
        if (ancestors.some(isViewportProperty)) return;
        if (hasMetadataAncestor(ancestors)) {
          context.report({ node: node.key, messageId: "moveThemeColor" });
        }
      },
    };
  },
};

const metadataRules = {
  rules: {
    "no-theme-color-in-metadata": rule,
  },
};

export default metadataRules;
